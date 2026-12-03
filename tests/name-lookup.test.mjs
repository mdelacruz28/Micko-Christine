import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { localBackend } from './helpers/neon.mjs';

test('missing middle name in guest list still resolves to the canonical invitation', async () => {
  const b = await localBackend();
  try {
    await b.db.query("UPDATE invitations SET group_label='Zaide Castro' WHERE invitation_id='inv-dummy'");
    await b.db.query("UPDATE guest_names SET display_name='Zaide Castro', normalized_name='zaide castro' WHERE invitation_id='inv-dummy'");
    const lookup = await b.verify('  Zaide   Jane   Castro  ');
    assert.equal(lookup.ok, true);
    assert.equal(lookup.data.invitation.guestName, 'Zaide Castro');
    assert.equal(lookup.data.invitation.reservedSeats, 1);
    assert.equal((await b.verify('Zaide Castro')).data.invitation.guestName, 'Zaide Castro');
  } finally { await b.db.close(); }
});

test('first and last name fallback fails closed when two invitations share them', async () => {
  const b = await localBackend();
  try {
    await b.db.query("UPDATE invitations SET group_label='Zaide Castro' WHERE invitation_id='inv-dummy'");
    await b.db.query("UPDATE guest_names SET display_name='Zaide Castro', normalized_name='zaide castro' WHERE invitation_id='inv-dummy'");
    await b.db.query("INSERT INTO invitations VALUES('inv-other','Zaide Jane Castro','individual',1,$1,1,true,false,'','')", [randomBytes(32).toString('hex')]);
    await b.db.query("INSERT INTO guest_names VALUES('name-other','inv-other','Zaide Jane Castro','zaide jane castro',true)");
    assert.equal((await b.verify('Zaide Other Castro')).error.code, 'VERIFICATION_FAILED');
    assert.equal((await b.verify('Zaide Castro')).data.invitation.guestName, 'Zaide Castro');
    assert.equal((await b.verify('Zaide Jane Castro')).data.invitation.guestName, 'Zaide Jane Castro');
  } finally { await b.db.close(); }
});

test('first and last name lookup preserves submitted privacy', async () => {
  const b = await localBackend();
  try {
    const lookup = await b.verify();
    const response = { attendance: 'declined', attendingCount: 0, attendeeNames: [], contactEmail: '', dietaryRestrictions: '', activities: [], message: '', acknowledged: true };
    const submitted = await b.call({ version: 2, action: 'submit', sessionToken: lookup.data.sessionToken, expectedRevision: 0, requestId: 'middle-name-test-request-12345', response });
    assert.equal(submitted.ok, true);
    assert.deepEqual((await b.verify('Dummy Middle Guest')).data, { alreadySubmitted: true });
  } finally { await b.db.close(); }
});
