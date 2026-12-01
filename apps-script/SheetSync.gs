// Paste into a NEW standalone Apps Script project. Do not add to the legacy RSVP writer.
// Script Properties: SPREADSHEET_ID, SHEET_SYNC_SECRET, RSVP_EXPORT_URL.
var LIVE_RSVP_TAB_ = 'Live RSVP';
var LIVE_RSVP_HEADERS_ = [
  'Invitation ID', 'Guest name', 'RSVP', 'Number attending', 'Attendee names',
  'Mobile number', 'Activities', 'Dietary restrictions', 'Special requests',
  'Message', 'Decline note', 'Submitted at (Manila)'
];

function sheetSyncConfig_() {
  var p = PropertiesService.getScriptProperties();
  var cfg = {
    spreadsheetId: p.getProperty('SPREADSHEET_ID'),
    secret: p.getProperty('SHEET_SYNC_SECRET'),
    exportUrl: p.getProperty('RSVP_EXPORT_URL')
  };
  if (!cfg.spreadsheetId || !cfg.secret || cfg.secret.length < 32 ||
      cfg.exportUrl !== 'https://micko-christine.vercel.app/api/rsvp-export') {
    throw new Error('Sheet sync is not configured');
  }
  return cfg;
}

function sheetSyncOutput_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var cfg = sheetSyncConfig_();
    var input = JSON.parse((e.postData && e.postData.contents) || '{}');
    if (input.secret !== cfg.secret) return sheetSyncOutput_({ ok: false });
    syncLiveRsvp_();
    return sheetSyncOutput_({ ok: true });
  } catch (error) {
    console.error('RSVP_SHEET_SYNC_FAILED');
    return sheetSyncOutput_({ ok: false });
  }
}

// Run manually once to authorize and fill the sheet, then schedule as catch-up.
function syncLiveRsvp() {
  syncLiveRsvp_();
}

function sheetSafeCell_(value) {
  if (typeof value === 'string' && /^[=+\-@]/.test(value)) return "'" + value;
  return value == null ? '' : value;
}

function syncLiveRsvp_() {
  var cfg = sheetSyncConfig_();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var response = UrlFetchApp.fetch(cfg.exportUrl, {
      method: 'get',
      headers: { Authorization: 'Bearer ' + cfg.secret },
      muteHttpExceptions: true
    });
    if (response.getResponseCode() !== 200) throw new Error('Export unavailable');
    var data = JSON.parse(response.getContentText());
    if (data.ok !== true || JSON.stringify(data.headers) !== JSON.stringify(LIVE_RSVP_HEADERS_) ||
        !Array.isArray(data.rows) || data.rows.length > 1000 ||
        data.rows.some(function (row) { return !Array.isArray(row) || row.length !== LIVE_RSVP_HEADERS_.length; })) {
      throw new Error('Invalid export');
    }
    var book = SpreadsheetApp.openById(cfg.spreadsheetId);
    var sheet = book.getSheetByName(LIVE_RSVP_TAB_) || book.insertSheet(LIVE_RSVP_TAB_);
    var values = [LIVE_RSVP_HEADERS_].concat(data.rows.map(function (row) {
      return row.map(sheetSafeCell_);
    }));
    var oldFilter = sheet.getFilter();
    if (oldFilter) oldFilter.remove();
    sheet.clearContents();
    sheet.getRange(1, 1, values.length, LIVE_RSVP_HEADERS_.length).setValues(values);
    sheet.setFrozenRows(1);
    if (values.length > 1) sheet.getRange(1, 1, values.length, LIVE_RSVP_HEADERS_.length).createFilter();
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

// Run once. The webhook usually updates immediately; this repairs missed calls.
function installLiveRsvpCatchup() {
  ScriptApp.getProjectTriggers().filter(function (trigger) {
    return trigger.getHandlerFunction() === 'syncLiveRsvp';
  }).forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });
  ScriptApp.newTrigger('syncLiveRsvp').timeBased().everyMinutes(5).create();
}
