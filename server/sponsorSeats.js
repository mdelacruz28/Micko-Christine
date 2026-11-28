import { createHash } from 'node:crypto';
import { fullName_, normalizeName_ } from './validation.js';

export function validateSponsorNames(names) {
  if (!Array.isArray(names) || names.length === 0 || names.length > 100) throw new Error('Invalid sponsor list');
  const normalized = names.map(name => {
    if (typeof name !== 'string') throw new Error('Invalid sponsor list');
    const clean = name.normalize('NFKC').trim().replace(/\s+/g, ' ');
    if (clean.length > 120 || !fullName_(clean)) throw new Error('Invalid sponsor list');
    return normalizeName_(clean);
  });
  if (new Set(normalized).size !== normalized.length) throw new Error('Duplicate sponsor names');
  return normalized;
}

export async function assignSponsorSeats(database, names, { apply = false, reviewedDigest = '', now = () => new Date().toISOString() } = {}) {
  const normalized = validateSponsorNames(names);
  return database.transaction(async db => {
    const control = (await db.query('SELECT id FROM rsvp_control WHERE id=1 FOR UPDATE')).rows[0];
    if (!control) throw new Error('RSVP control row is missing');
    const records = [];
    for (const name of normalized) {
      const matches = (await db.query('SELECT i.* FROM invitations i JOIN guest_names g USING(invitation_id) WHERE g.lookup_enabled AND g.normalized_name=$1 AND i.active FOR UPDATE OF i', [name])).rows;
      if (matches.length !== 1) throw new Error('Sponsor list does not match exactly one active invitation per name');
      const invitation = matches[0];
      const mappings = (await db.query('SELECT normalized_name,lookup_enabled FROM guest_names WHERE invitation_id=$1', [invitation.invitation_id])).rows;
      const responded = (await db.query('SELECT 1 FROM responses WHERE invitation_id=$1', [invitation.invitation_id])).rows.length > 0;
      const oneSeat = invitation.invitation_type === 'individual' && invitation.reserved_seats === 1;
      const twoSeats = invitation.invitation_type === 'couple' && invitation.reserved_seats === 2;
      if (responded || (!oneSeat && !twoSeats) || mappings.length !== 1 || !mappings[0].lookup_enabled || mappings[0].normalized_name !== name || normalizeName_(invitation.group_label) !== name) {
        throw new Error('Sponsor invitation is not eligible for a two-seat assignment');
      }
      records.push({ name, invitationId: invitation.invitation_id, type: invitation.invitation_type, seats: invitation.reserved_seats, version: invitation.code_version });
    }
    const digest = createHash('sha256').update(JSON.stringify(records)).digest('hex');
    if (apply) {
      if (!reviewedDigest || digest !== reviewedDigest) throw new Error('Sponsor review digest changed; prepare a new review');
      for (const record of records.filter(record => record.seats === 1)) {
        await db.query("UPDATE invitations SET invitation_type='couple', reserved_seats=2, code_version=code_version+1, updated_at=$2 WHERE invitation_id=$1", [record.invitationId, now()]);
      }
    }
    return { count: records.length, pending: records.filter(record => record.seats === 1).length, alreadyAssigned: records.filter(record => record.seats === 2).length, digest, applied: apply };
  });
}
