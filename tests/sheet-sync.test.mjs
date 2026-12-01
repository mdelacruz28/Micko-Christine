import test from 'node:test';
import assert from 'node:assert/strict';
import { createExportHandler } from '../api/rsvp-export.js';
import { notifySheetSync, sheetRows } from '../server/sheetSync.js';

const secret = 'this-is-a-test-secret-with-more-than-32-characters';
const record = {
  invitation_id: 'inv-1', group_label: 'Sample Guest', attendance: 'accepted',
  attending_count: 2, submitted_at: '2026-12-01T02:00:00.000Z',
  response_json: JSON.stringify({ attendeeNames: ['Sample Guest', 'Second Guest'],
    dietaryRestrictions: 'No nuts', activities: ['karaoke', 'photos'],
    message: 'Mobile number: 09123456789\n\nRSVP_DETAILS_V1\n' +
      JSON.stringify({ activities: ['dance', 'games', 'karaoke', 'photos'], specialRequests: 'Front row', message: 'Thank you!' }) })
};

function response() {
  return { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; },
    end(value) { this.body = JSON.parse(value); } };
}

test('Sheet row separates mobile, all activities and personal message', () => {
  const row = sheetRows([record])[0];
  assert.equal(row[4], 'Sample Guest, Second Guest');
  assert.equal(row[5], '09123456789');
  assert.equal(row[6], 'dance, games, karaoke, photos');
  assert.equal(row[7], 'No nuts');
  assert.equal(row[8], 'Front row');
  assert.equal(row[9], 'Thank you!');
});

test('Export rejects missing and wrong secrets before accessing guest data', async () => {
  let queries = 0;
  const handler = createExportHandler({ env: { SHEET_SYNC_SECRET: secret },
    query: async () => { queries++; return { rows: [record] }; } });
  for (const authorization of ['', 'Bearer wrong']) {
    const res = response();
    await handler({ method: 'GET', headers: { authorization } }, res);
    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { ok: false });
  }
  assert.equal(queries, 0);
  const res = response();
  await handler({ method: 'GET', headers: { authorization: `Bearer ${secret}` } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.rows[0][5], '09123456789');
  assert.equal(queries, 1);
});

test('Webhook refresh uses private secret and tolerates a failed Google call', async () => {
  const env = { SHEET_SYNC_SECRET: secret,
    SHEET_SYNC_WEBHOOK_URL: 'https://script.google.com/macros/s/abc123/exec' };
  let called = 0;
  const success = await notifySheetSync(env, async (_url, options) => {
    called++;
    assert.equal(JSON.parse(options.body).secret, secret);
    return { ok: true, json: async () => ({ ok: true }) };
  });
  assert.equal(success, true);
  assert.equal(called, 1);
  assert.equal(await notifySheetSync({}, async () => { throw new Error('Unexpected'); }), false);
});
