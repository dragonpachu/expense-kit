/**
 * WebApp.gs — the single HTTP entry point.
 *
 * Every request must carry ?token=... matching the token setup() generated and
 * stored in Script Properties. Nothing about that token lives in this repo.
 *
 * Routes:
 *   ?token=X                      → the app UI
 *   ?token=X&action=count         → { count } of uncategorised rows (phone badge)
 *   ?token=X&action=summary       → today / month totals as plain text
 *   ?token=X&action=add&amount=99&category=Food&note=lunch&payment=cash
 *                                 → append a manual row (the phone shortcut)
 */

function doGet(e) {
  var params = (e && e.parameter) || {};

  if (!safeEquals_(params.token, prop_(PROP.TOKEN, ''))) {
    return json_({ error: 'Unauthorized' });
  }

  switch (params.action) {
    case 'count':
      return json_(countUncategorized());

    case 'summary':
      return text_(summaryText_());

    case 'add':
      var r = addExpense({
        amount:   params.amount,
        category: params.category,
        note:     params.note,
        payment:  params.payment || 'cash',
        account:  params.account
      });
      return text_(r.error ? 'Error: ' + r.error
                           : 'Added ' + money_(r.amount) + (r.category ? ' to ' + r.category : ''));

    default:
      var tpl = HtmlService.createTemplateFromFile('index');
      tpl.token = params.token;
      tpl.currency = CONFIG.CURRENCY_SYMBOL;
      return tpl.evaluate()
        .setTitle('Expenses')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
}

/**
 * Constant-time-ish comparison. Apps Script is not the place for real crypto,
 * but this avoids leaking token length through early exit.
 */
function safeEquals_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!b) return false;
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function text_(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT);
}

function summaryText_() {
  var t = getSpendTrend();
  var mtd   = t.currentDaily.reduce(function(a, b) { return a + b; }, 0);
  var today = t.currentDaily[t.today - 1] || 0;
  var lines = [
    'Today: ' + money_(today),
    t.currentLabel + ': ' + money_(mtd),
    'Uncategorised rows: ' + t.uncategorised
  ];
  if (t.excludedCount) {
    lines.push('(excluded ' + t.excludedCount + ' transfer/bill rows worth ' + money_(t.excludedTotal) + ')');
  }
  return lines.join('\n');
}

/** The deployed URL, for the setup sidebar and the shortcut instructions. */
function webAppUrl() {
  return ScriptApp.getService().getUrl() + '?token=' + token_();
}
