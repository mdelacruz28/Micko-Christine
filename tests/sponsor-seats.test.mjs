import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { localBackend } from './helpers/neon.mjs';
import { assignSponsorSeats, validateSponsorNames } from '../server/sponsorSeats.js';

const backend = await localBackend();
const database = {
  async transaction(fn) {
    await backend.db.exec('BEGIN');
    try {
      const result = await fn(backend.db);
      await backend.db.exec('COMMIT');
      return result;
    } catch (error) {
      await backend.db.exec('ROLLBACK');
      throw error;
    }
  }
};
after(() => backend.db.close());
beforeEach(() => backend.reset());

test('sponsor assignment is reviewed, atomic and idempotent', async () => {
  const preview = await assignSponsorSeats(database, ['Dummy Guest']);
  assert.equal(preview.pending, 1);
  assert.equal((await backend.db.query('SELECT reserved_seats FROM invitations')).rows[0].reserved_seats, 1);
  await assert.rejects(() => assignSponsorSeats(database, ['Dummy Guest'], { apply: true, reviewedDigest: 'wrong' }), /digest changed/);
  const applied = await assignSponsorSeats(database, ['Dummy Guest'], { apply: true, reviewedDigest: preview.digest, now: () => '2026-11-28T00:00:00Z' });
  assert.equal(applied.applied, true);
  assert.equal(applied.pending, 1);
  const invitation = (await backend.db.query('SELECT invitation_type,reserved_seats,code_version,updated_at FROM invitations')).rows[0];
  assert.deepEqual(invitation, { invitation_type: 'couple', reserved_seats: 2, code_version: 2, updated_at: '2026-11-28T00:00:00Z' });
  assert.equal((await backend.verify()).data.invitation.reservedSeats, 2);
  const repeated = await assignSponsorSeats(database, ['Dummy Guest']);
  assert.equal(repeated.pending, 0);
  assert.equal(repeated.alreadyAssigned, 1);
});

test('sponsor assignment refuses answered or unmatched records', async () => {
  await assert.rejects(() => assignSponsorSeats(database, ['Unknown Guest']), /exactly one active/);
  const token = (await backend.verify()).data.sessionToken;
  assert.equal((await backend.call({ version: 2, action: 'submit', sessionToken: token, expectedRevision: 0, requestId: 'reviewed-request-1234567890123456', response: { attendance: 'declined', attendingCount: 0, attendeeNames: [], contactEmail: '', dietaryRestrictions: '', activities: [], message: '', acknowledged: true } })).ok, true);
  await assert.rejects(() => assignSponsorSeats(database, ['Dummy Guest']), /not eligible/);
  assert.equal((await backend.db.query('SELECT reserved_seats FROM invitations')).rows[0].reserved_seats, 1);
});

test('sponsor names require distinct complete names', () => {
  assert.deepEqual(validateSponsorNames(['Marita Cazeñas']), ['marita cazeñas']);
  assert.throws(() => validateSponsorNames(['Dummy Guest', ' dummy   guest ']), /Duplicate/);
  assert.throws(() => validateSponsorNames(['Single']), /Invalid/);
});
