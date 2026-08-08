/**
 * Ingest.gs — the Gmail side. Runs on a 30-minute trigger.
 *
 * Reads threads carrying the pending label, parses each message, appends a row,
 * then moves the thread to the done label. Categories are left blank on purpose:
 * you set them in the web app, which is faster and more accurate than a keyword
 * map guessing at merchant names.
 */

function processExpenseEmails() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    Logger.log('[ingest] Another run is in progress. Skipping.');
    return;
  }

  try {
    var pending = GmailApp.getUserLabelByName(CONFIG.LABEL_PENDING);
    if (!pending) {
      Logger.log('[ingest] Label "' + CONFIG.LABEL_PENDING + '" not found. Create it in Gmail first.');
      return;
    }

    var threads = pending.getThreads(0, CONFIG.MAX_THREADS);
    if (!threads.length) return;
    Logger.log('[ingest] ' + threads.length + ' pending thread(s).');

    var ss    = SS_();
    var sheet = ss.getSheetByName(CONFIG.SHEET_EXPENSES);
    if (!sheet) throw new Error('Sheet "' + CONFIG.SHEET_EXPENSES + '" not found. Run setup() first.');

    var props   = PropertiesService.getScriptProperties();
    var seen    = new Set(JSON.parse(props.getProperty(PROP.SEEN_IDS) || '[]'));
    var done    = GmailApp.getUserLabelByName(CONFIG.LABEL_DONE);
    var rows    = [];
    var newIds  = [];
    var tz      = tz_();

    threads.forEach(function(thread) {
      thread.getMessages().forEach(function(message) {
        var id = message.getId();
        if (seen.has(id)) return;

        try {
          var body   = message.getPlainBody();
          var parsed = parseAlert_(body) || parseWithLlm_(body);

          if (parsed) {
            var d = message.getDate();
            var row = new Array(CONFIG.COL_COUNT).fill('');
            row[CONFIG.COL.DATE     - 1] = Utilities.formatDate(d, tz, CONFIG.DATE_FORMAT);
            row[CONFIG.COL.CATEGORY - 1] = '';                 // you set this in the app
            row[CONFIG.COL.AMOUNT   - 1] = parsed.amount;
            row[CONFIG.COL.NOTE     - 1] = parsed.merchant;
            row[CONFIG.COL.MONTH    - 1] = Utilities.formatDate(d, tz, 'yyyy-MM');
            row[CONFIG.COL.PAYMENT  - 1] = parsed.payment;
            row[CONFIG.COL.ACCOUNT  - 1] = parsed.account;
            row[CONFIG.COL.SOURCE   - 1] = 'auto';
            rows.push(row);
            Logger.log('[ingest] queued ' + parsed.amount + ' | ' + parsed.merchant + ' | ' + parsed.via);

          } else if (looksLikeSpend_(body)) {
            logParseError_(ss, message.getSubject(), message.getDate(),
              'No pattern matched. Add a pattern for your bank — see docs/banks.md.');
          }
          // Anything that does not look like spend (OTPs, statements, offers)
          // is ignored quietly rather than filling the error log with noise.

        } catch (err) {
          logParseError_(ss, message.getSubject(), message.getDate(), String(err && err.message || err));
        }

        newIds.push(id);
      });

      if (done) thread.addLabel(done);
      thread.removeLabel(pending);
    });

    if (rows.length) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, CONFIG.COL_COUNT).setValues(rows);
      Logger.log('[ingest] wrote ' + rows.length + ' row(s).');
    }

    if (newIds.length) {
      var merged = [].concat(Array.from(seen), newIds).slice(-CONFIG.PROCESSED_ID_HISTORY);
      props.setProperty(PROP.SEEN_IDS, JSON.stringify(merged));
    }

  } finally {
    lock.releaseLock();
  }
}

/** Cheap check so we only log real misses, not every marketing email. */
function looksLikeSpend_(body) {
  return /(debited|spent|charged|withdrawn|paid to|transaction)/i.test(body);
}

function logParseError_(ss, subject, date, reason) {
  var sheet = ss.getSheetByName(CONFIG.SHEET_ERRORS);
  if (!sheet) return;
  sheet.appendRow([
    Utilities.formatDate(date || new Date(), tz_(), 'dd/MM/yyyy HH:mm:ss'),
    subject || '',
    reason || ''
  ]);
}

// ─── Triggers ──────────────────────────────────────────────────────────────

/** Creates the 30-minute ingest trigger. Safe to run twice — it de-duplicates. */
function createIngestTrigger() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'processExpenseEmails') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('processExpenseEmails').timeBased().everyMinutes(30).create();
  return 'Ingest trigger created — runs every 30 minutes.';
}

/** Forget which messages have been seen. Only needed if you re-import history. */
function clearProcessedIds() {
  PropertiesService.getScriptProperties().deleteProperty(PROP.SEEN_IDS);
  return 'Cleared.';
}
