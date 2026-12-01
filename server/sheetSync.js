import { timingSafeEqual } from 'node:crypto';
import { decodeResponseMessage } from '../src/utils/rsvpDetails.js';

export const SHEET_HEADERS = [
  'Invitation ID', 'Guest name', 'RSVP', 'Number attending', 'Attendee names',
  'Mobile number', 'Activities', 'Dietary restrictions', 'Special requests',
  'Message', 'Decline note', 'Submitted at (Manila)'
];

export function sheetRows(records) {
  return records.map(record => {
    const payload = JSON.parse(record.response_json);
    let details;
    try { details = decodeResponseMessage(payload.message || ''); }
    catch { details = { legacyMessage: payload.message || '' }; }
    const activities = Array.isArray(details.activities) ? details.activities : payload.activities || [];
    const submitted = new Date(record.submitted_at);
    return [
      record.invitation_id, record.group_label, record.attendance, record.attending_count,
      (payload.attendeeNames || []).join(', '), details.mobile || '', activities.join(', '),
      payload.dietaryRestrictions || '', details.specialRequests || '',
      details.message ?? details.legacyMessage ?? '', details.declineNote || '',
      Number.isNaN(submitted.getTime()) ? record.submitted_at :
        new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(submitted)
    ];
  });
}

export function validSyncSecret(candidate, secret) {
  if (typeof secret !== 'string' || secret.length < 32 || typeof candidate !== 'string') return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function notifySheetSync(env = process.env, fetchImpl = fetch) {
  const url = env.SHEET_SYNC_WEBHOOK_URL;
  const secret = env.SHEET_SYNC_SECRET;
  if (!url || !secret) return false;
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url) || secret.length < 32) {
    console.error('RSVP_SHEET_SYNC_CONFIG_INVALID');
    return false;
  }
  try {
    const response = await fetchImpl(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret }), signal: AbortSignal.timeout(5000), redirect: 'follow'
    });
    if (!response.ok || (await response.json()).ok !== true) throw new Error('Webhook failed');
    return true;
  } catch {
    // Neon has already committed. A scheduled full refresh repairs missed webhook calls.
    console.error('RSVP_SHEET_SYNC_RETRY_PENDING');
    return false;
  }
}
