/**
 * Trend.gs — daily spend for this month against the previous few months.
 *
 * Card repayments and transfers between your own accounts fire debit alerts but
 * are not fresh spend. They are excluded here, and the count and value of what
 * was excluded is returned so the app can show both figures rather than quietly
 * adjusting the number.
 */

function getSpendTrend() {
  var tz    = tz_();
  var now   = new Date();
  var year  = now.getFullYear();
  var month = now.getMonth();
  var today = now.getDate();

  var windowStart = new Date(year, month - CONFIG.BASELINE_MONTHS, 1);
  var data = sheet_().getDataRange().getValues();

  var months = {};
  for (var m = 0; m <= CONFIG.BASELINE_MONTHS; m++) {
    var d   = new Date(year, month - m, 1);
    var key = Utilities.formatDate(d, tz, 'yyyy-MM');
    months[key] = {
      label:     Utilities.formatDate(d, tz, 'MMM yyyy'),
      isCurrent: m === 0,
      days:      new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
      daily:     new Array(31).fill(0),
      cats:      {}
    };
  }

  var excludedCount = 0, excludedTotal = 0, uncategorised = 0;

  for (var i = 1; i < data.length; i++) {
    var raw = data[i][CONFIG.COL.DATE - 1];
    if (!raw) continue;
    var dt = new Date(raw);
    if (isNaN(dt) || dt < windowStart || dt > now) continue;

    var bucket = months[Utilities.formatDate(dt, tz, 'yyyy-MM')];
    if (!bucket) continue;

    var amt = parseFloat(data[i][CONFIG.COL.AMOUNT - 1]);
    if (isNaN(amt) || amt <= 0) continue;

    var cat  = String(data[i][CONFIG.COL.CATEGORY - 1] || '').trim();
    var note = String(data[i][CONFIG.COL.NOTE - 1] || '');

    if (CONFIG.EXCLUDE_CATEGORY_RX.test(cat) || CONFIG.EXCLUDE_NOTE_RX.test(note)) {
      excludedCount++; excludedTotal += amt;
      continue;
    }

    bucket.daily[dt.getDate() - 1] += amt;
    var key = cat || 'Uncategorised';
    if (!cat && bucket.isCurrent) uncategorised++;
    bucket.cats[key] = (bucket.cats[key] || 0) + amt;
  }

  var current = null, baseline = [];
  Object.keys(months).sort().forEach(function(k) {
    var b = months[k];
    b.daily = b.daily.slice(0, b.days);
    if (b.isCurrent) current = b; else baseline.push(b);
  });

  // Per-category baseline, scaled to the same point in the month so the
  // comparison is like for like. Approximate, and deliberately so — an exact
  // day-of-month replay would cost another full pass over the sheet.
  var catBaselineAvg = {};
  baseline.forEach(function(b) {
    Object.keys(b.cats).forEach(function(c) {
      var scaled = b.cats[c] * Math.min(today, b.days) / b.days;
      catBaselineAvg[c] = (catBaselineAvg[c] || 0) + scaled / baseline.length;
    });
  });

  return {
    today:          today,
    daysInMonth:    current.days,
    currentLabel:   current.label,
    currentDaily:   current.daily,
    currentCats:    current.cats,
    baseline:       baseline.map(function(b) { return { label: b.label, daily: b.daily }; }),
    catBaselineAvg: catBaselineAvg,
    floor:          getFloor_(),
    excludedCount:  excludedCount,
    excludedTotal:  excludedTotal,
    uncategorised:  uncategorised
  };
}

// ─── Month-end floor ───────────────────────────────────────────────────────

function getFloor()  { return { floor: getFloor_() }; }

function setFloor(value) {
  var v = parseFloat(String(value).replace(/[^\d.\-]/g, ''));
  if (isNaN(v)) return { error: 'Not a number', floor: getFloor_() };
  v = Math.max(0, Math.min(CONFIG.FLOOR_MAX, Math.round(v / 100) * 100));
  setProp_(PROP.FLOOR, v);
  return { ok: true, floor: v };
}

function getFloor_() {
  var v = parseFloat(prop_(PROP.FLOOR, CONFIG.DEFAULT_FLOOR));
  return isNaN(v) ? CONFIG.DEFAULT_FLOOR : v;
}
