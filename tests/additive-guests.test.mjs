import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { localBackend } from './helpers/neon.mjs';
import { addMissingGuests, validateGuestLists } from '../server/additiveGuests.js';

const backend = await localBackend();
const database = {
  async transaction(fn) {
    await backend.db.exec('BEGIN');
    try { const result = await fn(backend.db); await backend.db.exec('COMMIT'); return result; }
    catch (error) { await backend.db.exec('ROLLBACK'); throw error; }
  }
};
const pairs = Array.from({ length: 10 }, (_, i) => [`Sponsor ${String.fromCharCode(65 + i)} First`, `Sponsor ${String.fromCharCode(65 + i)} Second`]);
after(() => backend.db.close());
beforeEach(() => backend.reset());

test('additive import preserves existing invitations and responses and gives each sponsor one seat', async () => {
  const before = await backend.db.query('SELECT * FROM invitations');
  const lookup = await backend.verify();
  const submission = await backend.call({ version: 2, action: 'submit', sessionToken: lookup.data.sessionToken, expectedRevision: 0, requestId: 'reviewed-request-1234567890123456', response: { attendance: 'declined', attendingCount: 0, attendeeNames: [], contactEmail: '', dietaryRestrictions: '', activities: [], message: '', acknowledged: true } });
  assert.equal(submission.ok, true);
  const responseBefore = await backend.db.query('SELECT * FROM responses');
  const guests = ['Dummy Guest', 'New Guest'];
  const review = await addMissingGuests(database, guests, pairs);
  assert.deepEqual([review.existing, review.missing, review.sponsorSeats], [1, 21, 20]);
  assert.equal((await backend.db.query('SELECT count(*)::int AS n FROM invitations')).rows[0].n, 1);
  await assert.rejects(() => addMissingGuests(database, guests, pairs, { apply: true, reviewedDigest: 'wrong' }), /digest changed/);
  const applied = await addMissingGuests(database, guests, pairs, { apply: true, reviewedDigest: review.digest });
  assert.equal(applied.applied, true);
  assert.deepEqual((await backend.db.query("SELECT * FROM invitations WHERE group_label='Dummy Guest'")).rows, before.rows);
  assert.deepEqual((await backend.db.query('SELECT * FROM responses')).rows, responseBefore.rows);
  for (const person of pairs.flat()) assert.equal((await backend.verify(person)).data.invitation.reservedSeats, 1);
  const repeated = await addMissingGuests(database, guests, pairs);
  assert.equal(repeated.missing, 0);
});

test('import refuses unsupported existing two-seat invitations without partial inserts', async () => {
  await backend.db.query("UPDATE invitations SET invitation_type='couple',reserved_seats=2 WHERE group_label='Dummy Guest'");
  await assert.rejects(() => addMissingGuests(database, ['Dummy Guest', 'New Guest'], pairs), /manual review/);
  assert.equal((await backend.db.query('SELECT count(*)::int AS n FROM invitations')).rows[0].n, 1);
});

test('changed live records invalidate a reviewed import', async () => {
  const guests = ['New Guest'];
  const review = await addMissingGuests(database, guests, pairs);
  await backend.db.query("UPDATE invitations SET code_version=code_version+1 WHERE group_label='Dummy Guest'");
  await assert.rejects(() => addMissingGuests(database, guests, pairs, { apply: true, reviewedDigest: review.digest }), /digest changed/);
  assert.equal((await backend.db.query('SELECT count(*)::int AS n FROM invitations')).rows[0].n, 1);
});

test('later import reviews accept already assigned two-seat sponsors', async () => {
  const guests = ['Dummy Guest'];
  const review = await addMissingGuests(database, guests, pairs);
  await addMissingGuests(database, guests, pairs, { apply: true, reviewedDigest: review.digest });
  await backend.db.query("UPDATE invitations SET invitation_type='couple',reserved_seats=2 WHERE group_label=$1", [pairs[0][0]]);
  const repeated = await addMissingGuests(database, guests, pairs);
  assert.equal(repeated.existing, 21);
  assert.equal(repeated.missing, 0);
  assert.equal(repeated.sponsorSeats, 21);
});

test('lists require exactly ten unique named sponsor pairs', () => {
  assert.throws(() => validateGuestLists(['Dummy Guest'], [...pairs.slice(0, 9), ['Dummy Guest', 'New Guest']]), /Duplicate/);
  assert.throws(() => validateGuestLists(['Dummy Guest'], pairs.slice(0, 9)), /ten sponsor pairs/);
});
