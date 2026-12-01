import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../apps-script/SheetSync.gs', import.meta.url), 'utf8');
const secret = 'test-secret-that-is-longer-than-thirty-two-characters';
const headers = [
  'Invitation ID', 'Guest name', 'RSVP', 'Number attending', 'Attendee names',
  'Mobile number', 'Activities', 'Dietary restrictions', 'Special requests',
  'Message', 'Decline note', 'Submitted at (Manila)'
];

test('Standalone webhook rejects wrong secret and mirrors a valid response once', () => {
  let fetched = 0;
  let inserted = 0;
  let written;
  const tab = {
    clearContents() { written = null; },
    getFilter() { return null; },
    getRange(_row, _column, height, width) {
      assert.equal(width, 12);
      return { setValues(values) { assert.equal(height, values.length); written = values; }, createFilter() {} };
    },
    setFrozenRows(n) { assert.equal(n, 1); }
  };
  const props = {
    SPREADSHEET_ID: 'sheet-id', SHEET_SYNC_SECRET: secret,
    RSVP_EXPORT_URL: 'https://micko-christine.vercel.app/api/rsvp-export'
  };
  const context = vm.createContext({
    PropertiesService: { getScriptProperties: () => ({ getProperty: key => props[key] }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: value => ({ value, setMimeType() { return this; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    UrlFetchApp: { fetch: (_url, options) => {
      fetched++;
      assert.equal(options.headers.Authorization, `Bearer ${secret}`);
      return { getResponseCode: () => 200,
        getContentText: () => JSON.stringify({ ok: true, headers,
          rows: [['inv-1', 'Sample Guest', 'accepted', 1, 'Sample Guest', '09123456789', 'dance', '', '', '=SUM(1,2)', '', '2026-12-01 10:00:00']] }) };
    } },
    SpreadsheetApp: { openById: id => {
      assert.equal(id, 'sheet-id');
      return { getSheetByName: () => inserted ? tab : null,
        insertSheet: name => { assert.equal(name, 'Live RSVP'); inserted++; return tab; } };
    }, flush() {} },
    console: { error() {} }
  });
  vm.runInContext(source, context);
  assert.equal(JSON.parse(context.doPost({ postData: { contents: JSON.stringify({ secret: 'wrong' }) } }).value).ok, false);
  assert.equal(fetched, 0);
  assert.equal(JSON.parse(context.doPost({ postData: { contents: JSON.stringify({ secret }) } }).value).ok, true);
  assert.equal(inserted, 1);
  assert.equal(written.length, 2);
  assert.equal(written[1][9], "'=SUM(1,2)");
});
