/**
 * Setup.gs — run once, get a working tracker.
 *
 * setup() builds every tab with headers, formats and formulas, seeds a generic
 * category list, and generates your private access token. It is safe to run
 * again: existing tabs are left alone, only missing ones are created.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Expense tracker')
    .addItem('Run setup', 'setup')
    .addItem('Show my web app link', 'showLink')
    .addItem('Create 30-minute email trigger', 'createIngestTrigger')
    .addSeparator()
    .addItem('Fetch emails now', 'processExpenseEmails')
    .addToUi();
}

function setup() {
  var ss = SS_();

  buildExpenses_(ss);
  buildBudget_(ss);
  buildCategories_(ss);
  buildErrors_(ss);

  var token = prop_(PROP.TOKEN, null);
  if (!token) {
    token = generateToken_();
    setProp_(PROP.TOKEN, token);
  }
  if (!prop_(PROP.FLOOR, null)) setProp_(PROP.FLOOR, CONFIG.DEFAULT_FLOOR);
  if (!prop_(PROP.BANK,  null)) setProp_(PROP.BANK, 'auto');

  var msg =
    'Setup done.\n\n' +
    'Tabs created: ' + [CONFIG.SHEET_EXPENSES, CONFIG.SHEET_BUDGET,
                        CONFIG.SHEET_CATEGORIES, CONFIG.SHEET_ERRORS].join(', ') + '\n\n' +
    'Your access token has been generated and stored in Script Properties.\n' +
    'Next: Deploy > New deployment > Web app, then run "Show my web app link".';

  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
  return msg;
}

function showLink() {
  var url;
  try {
    url = webAppUrl();
  } catch (e) {
    url = 'Not deployed yet. Use Deploy > New deployment > Web app first.';
  }
  try {
    SpreadsheetApp.getUi().alert('Your private app link\n\n' + url +
      '\n\nTreat this like a password — anyone with it can add and edit rows.');
  } catch (e) { Logger.log(url); }
  return url;
}

/** 32 hex characters from Apps Script's crypto-backed UUID. */
function generateToken_() {
  return Utilities.getUuid().replace(/-/g, '');
}

/** Regenerate if the link ever leaks. Old links stop working immediately. */
function rotateToken() {
  var t = generateToken_();
  setProp_(PROP.TOKEN, t);
  return 'New token set. Update your phone shortcut with the new link.';
}

// ─── Tab builders ──────────────────────────────────────────────────────────

function getOrCreate_(ss, name) {
  var s = ss.getSheetByName(name);
  return { sheet: s || ss.insertSheet(name), existed: !!s };
}

function buildExpenses_(ss) {
  var r = getOrCreate_(ss, CONFIG.SHEET_EXPENSES);
  if (r.existed) return;
  var s = r.sheet;

  s.getRange(1, 1, 1, CONFIG.COL_COUNT)
    .setValues([['Date', 'Category', 'Amount', 'Note', 'Month', 'Payment method', 'Account', 'Source']])
    .setFontWeight('bold').setBackground('#f1efe8');

  s.setFrozenRows(1);
  s.getRange('A:A').setNumberFormat(CONFIG.DATE_FORMAT);
  s.getRange('C:C').setNumberFormat('#,##0.00');
  s.setColumnWidth(4, 260);

  // Blank category = needs your attention. Makes the queue visible in the sheet too.
  var rule = SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND($A2<>"",$B2="")')
    .setBackground('#fcebeb')
    .setRanges([s.getRange(2, 1, s.getMaxRows() - 1, CONFIG.COL_COUNT)])
    .build();
  s.setConditionalFormatRules([rule]);
}

function buildBudget_(ss) {
  var r = getOrCreate_(ss, CONFIG.SHEET_BUDGET);
  if (r.existed) return;
  var s = r.sheet;
  var exp = CONFIG.SHEET_EXPENSES;

  // The four cells the app reads are declared in CONFIG.BUDGET_CELLS.
  // Change the layout freely, then update those refs to match.
  s.getRange('A1').setValue('This month').setFontWeight('bold');
  s.getRange('A2:B6').setValues([
    ['Income',            0],
    ['Fixed expenses',    0],
    ['Card bills',        0],
    ['Spent this month',  '=SUMIFS(' + exp + '!C:C,' + exp + '!E:E,TEXT(TODAY(),"yyyy-MM"))'],
    ['In hand',           '=B2-B3-B4-B5']
  ]);
  s.getRange('B2:B6').setNumberFormat('#,##0.00');
  s.getRange('A2:A6').setFontWeight('bold');
  s.setColumnWidth(1, 180);

  s.getRange('A8').setValue('Per-category budget').setFontWeight('bold');
  s.getRange('A9:D9').setValues([['Category', 'Budget', 'Spent', 'Left']])
    .setFontWeight('bold').setBackground('#f1efe8');
  s.getRange('A10:D10').setValues([[
    '=IFERROR(SORT(UNIQUE(FILTER(' + CONFIG.SHEET_CATEGORIES + '!A2:A,' + CONFIG.SHEET_CATEGORIES + '!A2:A<>""))),"")',
    0,
    '=IF($A10="","",SUMIFS(' + exp + '!$C:$C,' + exp + '!$B:$B,$A10,' + exp + '!$E:$E,TEXT(TODAY(),"yyyy-MM")))',
    '=IF($A10="","",$B10-$C10)'
  ]]);
  s.getRange('B10:D10').setNumberFormat('#,##0.00');
  s.getRange('A1').setNote(
    'Fill in Income, Fixed expenses and Card bills by hand each month. ' +
    'Spent and In hand calculate themselves.');
}

function buildCategories_(ss) {
  var r = getOrCreate_(ss, CONFIG.SHEET_CATEGORIES);
  if (r.existed) return;
  var s = r.sheet;

  s.getRange('A1:B1').setValues([['Category', 'Keywords (comma separated, optional)']])
    .setFontWeight('bold').setBackground('#f1efe8');
  s.setFrozenRows(1);

  // Deliberately bland starter set. Rename, delete, add — it is your list.
  s.getRange('A2:B11').setValues([
    ['Groceries',   'supermarket, grocery, market, vegetables, fruit'],
    ['Eating out',  'restaurant, cafe, coffee, takeaway, delivery'],
    ['Transport',   'fuel, petrol, diesel, taxi, train, bus, parking'],
    ['Bills',       'electricity, water, internet, phone, broadband'],
    ['Health',      'pharmacy, doctor, hospital, clinic, dentist'],
    ['Shopping',    'clothes, electronics, online'],
    ['Home',        'repair, furniture, cleaning'],
    ['Family',      'gift, school, childcare'],
    ['Transfers',   'card bill, self transfer, own account'],
    ['Other',       '']
  ]);
  s.setColumnWidth(1, 160);
  s.setColumnWidth(2, 420);
  s.getRange('A1').setNote(
    'Keywords are a convenience for future auto-suggestions. The app never ' +
    'auto-assigns a category from them — you always confirm.');
}

function buildErrors_(ss) {
  var r = getOrCreate_(ss, CONFIG.SHEET_ERRORS);
  if (r.existed) return;
  var s = r.sheet;
  s.getRange('A1:C1').setValues([['When', 'Email subject', 'Why it failed']])
    .setFontWeight('bold').setBackground('#f1efe8');
  s.setFrozenRows(1);
  s.setColumnWidth(2, 380);
  s.setColumnWidth(3, 380);
  s.getRange('A1').setNote(
    'Every row here is spend that did NOT make it into your totals. ' +
    'Check this tab when reviewing the month.');
}
