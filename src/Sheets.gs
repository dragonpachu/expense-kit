/**
 * Sheets.gs — every read and write the web app makes against the Expenses tab.
 * Called from the browser via google.script.run.
 */

function sheet_() {
  var s = SS_().getSheetByName(CONFIG.SHEET_EXPENSES);
  if (!s) throw new Error('Sheet "' + CONFIG.SHEET_EXPENSES + '" not found. Run setup().');
  return s;
}

function rowToObject_(values, i) {
  var raw = values[i][CONFIG.COL.DATE - 1];
  return {
    row:      i + 1,
    date:     raw ? Utilities.formatDate(new Date(raw), tz_(), 'dd MMM yyyy') : '',
    category: values[i][CONFIG.COL.CATEGORY - 1],
    amount:   values[i][CONFIG.COL.AMOUNT   - 1],
    note:     values[i][CONFIG.COL.NOTE     - 1],
    payment:  values[i][CONFIG.COL.PAYMENT  - 1],
    account:  values[i][CONFIG.COL.ACCOUNT  - 1],
    source:   values[i][CONFIG.COL.SOURCE   - 1]
  };
}

function isBlank_(v) {
  return v === '' || v === null || v === undefined;
}

/** Rows the parser could not categorise. Newest first. */
function getUncategorizedRows() {
  var data = sheet_().getDataRange().getValues();
  var out = [];
  for (var i = 1; i < data.length; i++) {
    if (isBlank_(data[i][CONFIG.COL.CATEGORY - 1]) && !isBlank_(data[i][CONFIG.COL.AMOUNT - 1])) {
      out.push(rowToObject_(data, i));
    }
  }
  return out.reverse();
}

function countUncategorized() {
  return { count: getUncategorizedRows().length };
}

/** The N most recent categorised rows, for the review list. */
function getLatestExpenses(n) {
  var data = sheet_().getDataRange().getValues();
  var out = [];
  for (var i = 1; i < data.length; i++) {
    if (!isBlank_(data[i][CONFIG.COL.CATEGORY - 1])) out.push(rowToObject_(data, i));
  }
  return out.reverse().slice(0, n || 10);
}

/**
 * Category list, from the Categories tab, falling back to whatever is already
 * in use in the sheet. Never hardcoded in this repo.
 */
function getCategories() {
  var ss = SS_();
  var cat = ss.getSheetByName(CONFIG.SHEET_CATEGORIES);
  if (cat && cat.getLastRow() > 1) {
    var vals = cat.getRange(2, 1, cat.getLastRow() - 1, 1).getValues();
    var list = vals.map(function(r) { return String(r[0] || '').trim(); })
                   .filter(function(v) { return v; });
    if (list.length) return list.sort();
  }
  var data = sheet_().getDataRange().getValues();
  var seen = {}, out = [];
  for (var i = 1; i < data.length; i++) {
    var v = String(data[i][CONFIG.COL.CATEGORY - 1] || '').trim();
    if (v && !seen[v]) { seen[v] = true; out.push(v); }
  }
  return out.sort();
}

/**
 * Categorise a row that has no category yet.
 * Re-reads first so two open tabs cannot overwrite each other.
 */
function saveRow(rowNum, category, note, amount) {
  if (!category || !String(category).trim()) return { error: 'Pick a category.' };

  var sheet = sheet_();
  var r = parseInt(rowNum, 10);

  var current = sheet.getRange(r, CONFIG.COL.CATEGORY).getValue();
  if (!isBlank_(current)) {
    return { skipped: true, message: 'Already categorised elsewhere — refresh to see it.' };
  }

  sheet.getRange(r, CONFIG.COL.CATEGORY).setValue(String(category).trim());
  if (note !== null && note !== undefined) {
    sheet.getRange(r, CONFIG.COL.NOTE).setValue(String(note));
  }
  if (amount !== null && amount !== undefined && amount !== '') {
    var n = parseFloat(String(amount).replace(/[^0-9.]/g, ''));
    if (!isNaN(n)) sheet.getRange(r, CONFIG.COL.AMOUNT).setValue(n);
  }
  SpreadsheetApp.flush();
  return { ok: true };
}

/** Edit any row, categorised or not. */
function updateRow(rowNum, category, note, amount) {
  var sheet = sheet_();
  var r = parseInt(rowNum, 10);

  if (category !== null && category !== undefined && String(category).trim() !== '') {
    sheet.getRange(r, CONFIG.COL.CATEGORY).setValue(String(category).trim());
  }
  if (note !== null && note !== undefined) {
    sheet.getRange(r, CONFIG.COL.NOTE).setValue(String(note));
  }
  if (amount !== null && amount !== undefined && amount !== '') {
    var n = parseFloat(String(amount).replace(/[^0-9.]/g, ''));
    if (!isNaN(n)) sheet.getRange(r, CONFIG.COL.AMOUNT).setValue(n);
  }
  SpreadsheetApp.flush();
  return { ok: true };
}

function deleteRow(rowNum) {
  sheet_().deleteRow(parseInt(rowNum, 10));
  SpreadsheetApp.flush();
  return { ok: true };
}

/** Manual entry — used by the phone shortcut and the app's add form. */
function addExpense(payload) {
  var p = payload || {};
  var amount = parseFloat(String(p.amount).replace(/[^0-9.]/g, ''));
  if (!isFinite(amount) || amount <= 0) return { error: 'Amount must be a positive number.' };

  var now = new Date();
  var tz  = tz_();
  var row = new Array(CONFIG.COL_COUNT).fill('');
  row[CONFIG.COL.DATE     - 1] = Utilities.formatDate(now, tz, CONFIG.DATE_FORMAT);
  row[CONFIG.COL.CATEGORY - 1] = p.category || '';
  row[CONFIG.COL.AMOUNT   - 1] = amount;
  row[CONFIG.COL.NOTE     - 1] = p.note || '';
  row[CONFIG.COL.MONTH    - 1] = Utilities.formatDate(now, tz, 'yyyy-MM');
  row[CONFIG.COL.PAYMENT  - 1] = p.payment || 'cash';
  row[CONFIG.COL.ACCOUNT  - 1] = p.account || '';
  row[CONFIG.COL.SOURCE   - 1] = 'manual';

  var sheet = sheet_();
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, CONFIG.COL_COUNT).setValues([row]);
  SpreadsheetApp.flush();
  return { ok: true, amount: amount, category: row[CONFIG.COL.CATEGORY - 1] };
}

/** Headline numbers for the summary card. Missing cells degrade to null. */
function getBudgetSummary() {
  var sheet = SS_().getSheetByName(CONFIG.SHEET_BUDGET);
  if (!sheet) return { error: 'Sheet "' + CONFIG.SHEET_BUDGET + '" not found.' };

  var c = CONFIG.BUDGET_CELLS;
  var get = function(ref) {
    var v = sheet.getRange(ref).getValue();
    return (v === '' || v === null) ? null : v;
  };
  return [
    { label: 'Income',      value: get(c.INCOME) },
    { label: 'Card bills',  value: get(c.CARD_BILLS) },
    { label: 'Spent',       value: get(c.MONTH_SPEND) },
    { label: 'In hand',     value: get(c.IN_HAND) }
  ];
}
