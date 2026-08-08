/**
 * Parser.gs — turn one alert email body into { amount, merchant, account, payment }.
 *
 * Three tiers, cheapest first:
 *   1. the bank template you selected      (free, instant, deterministic)
 *   2. the generic amount-only pattern     (free, gets the number, blank merchant)
 *   3. optional LLM read of the body       (only if you set an API key, only on miss)
 *
 * A miss is never silent: it lands in the ParseErrors tab with the subject, so
 * you can see exactly what your month is missing.
 */

function parseAlert_(body) {
  var clean = normaliseBody_(body);

  var templates = activeTemplates_();
  for (var t = 0; t < templates.length; t++) {
    var pats = templates[t].patterns;
    for (var p = 0; p < pats.length; p++) {
      var m = clean.match(pats[p].re);
      if (m && m.groups && m.groups.amount) {
        var amt = toNumber_(m.groups.amount);
        if (!isFinite(amt) || amt <= 0) continue;
        return {
          amount:   amt,
          merchant: cleanMerchant_(m.groups.merchant || ''),
          account:  m.groups.account ? String(m.groups.account).slice(-4) : '',
          payment:  pats[p].payment || '',
          via:      templates[t].label + ':' + pats[p].name
        };
      }
    }
  }
  return null;
}

/** Collapse the whitespace and markup noise that breaks otherwise-good regexes. */
function normaliseBody_(body) {
  return String(body)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\*/g, '')
    .replace(/ /g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function toNumber_(s) {
  return parseFloat(String(s).replace(/,/g, ''));
}

function cleanMerchant_(s) {
  return String(s)
    .replace(/\s+/g, ' ')
    .replace(/[.,;]+$/, '')
    .trim()
    .slice(0, 80);
}

// ─── Tier 3: optional LLM fallback ─────────────────────────────────────────

/**
 * Ask the model to read one alert. Returns the same shape as parseAlert_, or
 * null. Costs a fraction of a cent per email and only runs on emails the
 * patterns missed. Requires ANTHROPIC_API_KEY in Script Properties.
 *
 * Note this sends the alert body to the Anthropic API. If you would rather no
 * financial email ever leaves Google, leave the key unset — the kit works
 * without it, it just files misses to ParseErrors instead.
 */
function parseWithLlm_(body) {
  var key = prop_(PROP.API_KEY, null);
  if (!key) return null;

  var prompt =
    'Extract the transaction from this bank alert. Reply with ONLY a JSON object, ' +
    'no prose, using exactly these keys: amount (number), merchant (string), ' +
    'account (string, last 4 digits or ""), payment (one of "upi","card","cash","atm","netbanking",""). ' +
    'If this is not a debit/spend alert, reply {"amount":0}.\n\nAlert:\n' +
    normaliseBody_(body).slice(0, 2000);

  try {
    var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({
        model: CONFIG.AI_MODEL,
        max_tokens: 200,
        messages: [{ role: 'user', content: prompt }]
      }),
      muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) return null;

    var text = (JSON.parse(res.getContentText()).content || [])
      .filter(function(b) { return b.type === 'text'; })
      .map(function(b) { return b.text; }).join('');

    var json = text.match(/\{[\s\S]*\}/);
    if (!json) return null;
    var out = JSON.parse(json[0]);
    if (!out.amount || out.amount <= 0) return null;

    return {
      amount:   Number(out.amount),
      merchant: cleanMerchant_(out.merchant || ''),
      account:  String(out.account || '').slice(-4),
      payment:  out.payment || '',
      via:      'llm'
    };
  } catch (e) {
    Logger.log('LLM parse failed: ' + e);
    return null;
  }
}

// ─── Bench: paste a sample alert, see what the parser makes of it ───────────

/**
 * Run this from the editor with your own alert text to check a template before
 * trusting it with a month of data. Prints the result to the execution log.
 */
function testParser() {
  var SAMPLE = 'Paste one of your bank alert emails here, between the quotes.';
  var r = parseAlert_(SAMPLE) || parseWithLlm_(SAMPLE);
  Logger.log(r ? JSON.stringify(r, null, 2) : 'No pattern matched. See docs/banks.md to add one.');
  return r;
}
