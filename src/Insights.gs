/**
 * Insights.gs — "will I make it to month end" in four bullets.
 *
 * Uses the Anthropic API when ANTHROPIC_API_KEY is set, and a deterministic
 * rule engine when it is not. The rules path is not a degraded mode: it gives
 * the same four answers, just in plainer wording. Nobody has to buy an API key
 * to use this kit.
 */

function getAiInsights() {
  var trend  = getSpendTrend();
  var budget = getBudgetSummary();
  var floor  = trend.floor;

  var inHand = null;
  if (budget && budget.length) {
    budget.forEach(function(item) {
      if (/in hand/i.test(item.label)) {
        var v = parseFloat(String(item.value).replace(/[^\d.\-]/g, ''));
        if (!isNaN(v)) inHand = v;
      }
    });
  }

  var mtd       = trend.currentDaily.reduce(function(a, b) { return a + b; }, 0);
  var daysLeft  = trend.daysInMonth - trend.today;
  var spendable = inHand !== null ? inHand - floor : null;
  var perDay    = (spendable !== null && daysLeft > 0) ? spendable / daysLeft : null;

  var blTotals = trend.baseline.map(function(b) {
    return b.daily.reduce(function(a, x) { return a + x; }, 0);
  });
  var blAvgTotal = blTotals.length ? blTotals.reduce(function(a, x) { return a + x; }, 0) / blTotals.length : 0;
  var blSameDay = trend.baseline.map(function(b) {
    return b.daily.slice(0, trend.today).reduce(function(a, x) { return a + x; }, 0);
  });
  var blAvgSameDay = blSameDay.length ? blSameDay.reduce(function(a, x) { return a + x; }, 0) / blSameDay.length : 0;

  var cacheKey = 'insights_' + trend.currentLabel.replace(/\s/g, '') +
                 '_d' + trend.today + '_f' + floor + '_' + Math.round(inHand || 0);
  var cache = CacheService.getScriptCache();
  var hit = cache.get(cacheKey);
  if (hit) return JSON.parse(hit);

  var args = [trend, floor, inHand, mtd, daysLeft, spendable, perDay, blAvgTotal, blAvgSameDay];
  var aiText = callClaude_(buildPrompt_.apply(null, args));
  var result = aiText
    ? { source: 'ai',    text: aiText,                        floor: floor }
    : { source: 'rules', bullets: ruleInsights_.apply(null, args), floor: floor };

  cache.put(cacheKey, JSON.stringify(result), CONFIG.INSIGHTS_CACHE_H * 3600);
  return result;
}

function buildPrompt_(t, floor, inHand, mtd, daysLeft, spendable, perDay, blAvgTotal, blAvgSameDay) {
  var cur = CONFIG.CURRENCY_SYMBOL;
  var catLines = Object.keys(t.currentCats)
    .sort(function(a, b) { return t.currentCats[b] - t.currentCats[a]; })
    .slice(0, 8)
    .map(function(c) {
      var base = t.catBaselineAvg[c] || 0;
      return '  ' + c + ': ' + cur + Math.round(t.currentCats[c]) +
             ' so far, normally ' + cur + Math.round(base) + ' by now';
    }).join('\n');

  return 'You help someone watch their spending.\n\n' + CONFIG.STYLE_GUIDE + '\n\n' +
    'Numbers for ' + t.currentLabel + ', day ' + t.today + ' of ' + t.daysInMonth + ':\n' +
    '- Spent so far: ' + cur + Math.round(mtd) + '\n' +
    '- By this day in the last ' + CONFIG.BASELINE_MONTHS + ' months: about ' + cur + Math.round(blAvgSameDay) +
      '. Those months ended around ' + cur + Math.round(blAvgTotal) + '.\n' +
    '- In hand now: ' + (inHand !== null ? cur + Math.round(inHand) : 'not known') + '\n' +
    '- Days left: ' + daysLeft + '\n' +
    '- Wants at least ' + cur + Math.round(floor) + ' left at month end, leaving ' +
      (spendable !== null ? cur + Math.round(spendable) : '?') + ' to spend, about ' +
      (perDay !== null ? cur + Math.round(perDay) : '?') + ' a day.\n' +
    '- Category spend:\n' + catLines + '\n\n' +
    'Give exactly 4 bullets, nothing else:\n' +
    '1. Will they hit ' + cur + Math.round(floor) + ' or not, and by how much.\n' +
    '2. The category eating the most, and what to cap it at.\n' +
    '3. Any regular bill that usually lands later in the month and has not come yet.\n' +
    '4. What they can spend per day from today.\n' +
    'Start each line with "- ". No heading, no closing line.';
}

function callClaude_(prompt) {
  var key = prop_(PROP.API_KEY, null);
  if (!key) return null;
  try {
    var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({
        model: CONFIG.AI_MODEL,
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }]
      }),
      muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) {
      Logger.log('Anthropic API error: ' + res.getContentText());
      return null;
    }
    return (JSON.parse(res.getContentText()).content || [])
      .filter(function(b) { return b.type === 'text'; })
      .map(function(b) { return b.text; }).join('\n');
  } catch (e) {
    Logger.log('Anthropic API exception: ' + e);
    return null;
  }
}

/** Deterministic fallback. Same four answers, no API key, no network call. */
function ruleInsights_(t, floor, inHand, mtd, daysLeft, spendable, perDay, blAvgTotal, blAvgSameDay) {
  var out = [];
  var runRate   = t.today > 0 ? mtd / t.today * t.daysInMonth : 0;
  var willSpend = runRate - mtd;

  if (spendable === null) {
    out.push('In hand is not filled in on the Budget tab, so the ' + money_(floor) + ' target cannot be checked.');
  } else if (willSpend <= spendable) {
    out.push('You should end with about ' + money_(inHand - willSpend) + ' left — ' +
             money_(spendable - willSpend) + ' above your ' + money_(floor) + ' target.');
  } else {
    out.push('At this pace you fall short by ' + money_(willSpend - spendable) + '. Cut ' +
             money_((willSpend - spendable) / Math.max(daysLeft, 1)) + ' a day to fix it.');
  }

  var top = null;
  Object.keys(t.currentCats).forEach(function(c) {
    if (!top || t.currentCats[c] > t.currentCats[top]) top = c;
  });
  if (top) {
    var base = t.catBaselineAvg[top] || 0;
    if (t.currentCats[top] > base * 1.25 && t.currentCats[top] > 1000) {
      out.push(top + ' is your biggest spend at ' + money_(t.currentCats[top]) +
               '. Normally ' + money_(base) + ' by now. Hold it there.');
    } else {
      out.push(top + ' is your biggest spend at ' + money_(t.currentCats[top]) + ', which is normal for this point.');
    }
  }

  var pending = [];
  Object.keys(t.catBaselineAvg).forEach(function(c) {
    var cur = t.currentCats[c] || 0;
    var fullBase = t.catBaselineAvg[c] * t.daysInMonth / Math.max(t.today, 1);
    if (cur < 100 && fullBase > 2000) pending.push({ name: c, amt: fullBase });
  });
  pending.sort(function(a, b) { return b.amt - a.amt; });
  if (pending.length) {
    var shown = pending.slice(0, 2).map(function(p) { return p.name + ' about ' + money_(p.amt); }).join(' and ');
    var more  = pending.length > 2 ? ' Plus ' + (pending.length - 2) + ' smaller ones.' : '';
    out.push('Not come yet this month: ' + shown + '. Keep that aside.' + more);
  } else {
    out.push('No big regular bill is missing this month so far.');
  }

  if (perDay !== null && daysLeft > 0) {
    out.push('You can spend ' + money_(perDay) + ' a day for the next ' + daysLeft + ' days.');
  }

  if (t.excludedCount > 0) {
    out.push('Left out ' + t.excludedCount + ' card bill or transfer row(s) worth ' +
             money_(t.excludedTotal) + '. Those are not real spend.');
  }
  if (t.uncategorised > 0) {
    out.push(t.uncategorised + ' row(s) still have no category. Sort them for a truer split.');
  }
  return out;
}
