import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { fullName_, normalizeName_ } from './validation.js';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const cleanName = value => {
  if (typeof value !== 'string' || /[\p{Cc}\p{Cf}]/u.test(value)) throw new Error('Invalid guest name');
  const name = value.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (name.length > 120 || !fullName_(name)) throw new Error('Invalid guest name');
  return name;
};

export function validateGuestLists(guests, pairs) {
  if (!Array.isArray(guests) || !guests.length || guests.length > 1000 || !Array.isArray(pairs) || pairs.length !== 10 || pairs.some(pair => !Array.isArray(pair) || pair.length !== 2)) throw new Error('Expected a guest list and exactly ten sponsor pairs');
  const cleanedGuests = guests.map(cleanName);
  const cleanedPairs = pairs.map(pair => pair.map(cleanName));
  const all = [...cleanedGuests, ...cleanedPairs.flat()];
  if (new Set(all.map(normalizeName_)).size !== all.length) throw new Error('Duplicate names across guest and sponsor lists');
  return { guests: cleanedGuests, pairs: cleanedPairs };
}

export async function addMissingGuests(database, guests, pairs, { apply = false, reviewedDigest = '', now = () => new Date().toISOString() } = {}) {
  const validated = validateGuestLists(guests, pairs);
  const requested = [...validated.guests, ...validated.pairs.flat()];
  const sponsorNames = new Set(validated.pairs.flat().map(normalizeName_));
  return database.transaction(async db => {
    const control = (await db.query('SELECT id FROM rsvp_control WHERE id=1 FOR UPDATE')).rows[0];
    if (!control) throw new Error('RSVP control row is missing');
    const invitations = (await db.query('SELECT invitation_id,group_label,invitation_type,reserved_seats,code_version,active FROM invitations ORDER BY invitation_id')).rows;
    const names = (await db.query('SELECT name_id,invitation_id,display_name,normalized_name,lookup_enabled FROM guest_names ORDER BY name_id')).rows;
    const responses = (await db.query('SELECT invitation_id FROM responses ORDER BY invitation_id')).rows;
    const byInvitation = new Map(invitations.map(invitation => [invitation.invitation_id, invitation]));
    const mappings = new Map();
    for (const row of names) {
      const list = mappings.get(row.normalized_name) || [];
      list.push(row);
      mappings.set(row.normalized_name, list);
    }
    const missing = [];
    const existing = [];
    for (const name of requested) {
      const key = normalizeName_(name);
      const matches = mappings.get(key) || [];
      if (!matches.length) {
        if (invitations.some(invitation => normalizeName_(invitation.group_label) === key)) throw new Error('Existing invitation label needs manual review; no records changed');
        missing.push(name);
        continue;
      }
      if (matches.length !== 1) throw new Error('Existing guest name has ambiguous mappings');
      const match = matches[0];
      const invitation = byInvitation.get(match.invitation_id);
      const related = names.filter(row => row.invitation_id === match.invitation_id);
      const oneSeat = invitation?.invitation_type === 'individual' && invitation.reserved_seats === 1;
      const twoSeatSponsor = sponsorNames.has(key) && invitation?.invitation_type === 'couple' && invitation.reserved_seats === 2;
      if (!invitation?.active || !match.lookup_enabled || related.length !== 1 || (!oneSeat && !twoSeatSponsor) || normalizeName_(invitation.group_label) !== key) {
        throw new Error('Existing guest invitation needs manual review; no records changed');
      }
      existing.push(name);
    }
    // Review the complete relevant database state, including response IDs. Any change
    // between review and apply invalidates the digest before an insert is attempted.
    const digest = hash({ requested, pairs: validated.pairs, invitations, names, responses });
    const sponsorSeats = validated.pairs.flat().reduce((total, name) => {
      const match = (mappings.get(normalizeName_(name)) || [])[0];
      return total + (match ? byInvitation.get(match.invitation_id).reserved_seats : 1);
    }, 0);
    if (apply) {
      if (!reviewedDigest || reviewedDigest !== digest) throw new Error('Guest review digest changed; prepare a new review');
      const stamp = now();
      for (const name of missing) {
        const invitationId = randomUUID();
        const nameId = randomUUID();
        await db.query("INSERT INTO invitations(invitation_id,group_label,invitation_type,reserved_seats,code_digest,code_version,active,updates_allowed,created_at,updated_at) VALUES($1,$2,'individual',1,$3,1,true,false,$4,$4)", [invitationId, name, randomBytes(32).toString('hex'), stamp]);
        await db.query('INSERT INTO guest_names(name_id,invitation_id,display_name,normalized_name,lookup_enabled) VALUES($1,$2,$3,$4,true)', [nameId, invitationId, name, normalizeName_(name)]);
      }
    }
    return { guests: validated.guests.length, sponsorPairs: validated.pairs.length, sponsorSeats, existing: existing.length, missing: missing.length, digest, applied: apply };
  });
}
