import { getPool } from '../server/database.js';
import { SHEET_HEADERS, sheetRows, validSyncSecret } from '../server/sheetSync.js';

export function createExportHandler({ query, env = process.env } = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      res.statusCode = 405;
      return res.end(JSON.stringify({ ok: false }));
    }
    if (!env.SHEET_SYNC_SECRET || env.SHEET_SYNC_SECRET.length < 32) {
      res.statusCode = 503;
      return res.end(JSON.stringify({ ok: false }));
    }
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
    if (!match || !validSyncSecret(match[1], env.SHEET_SYNC_SECRET)) {
      res.statusCode = 401;
      return res.end(JSON.stringify({ ok: false }));
    }
    try {
      const dbQuery = query || (sql => getPool().query(sql));
      const result = await dbQuery(`SELECT i.group_label, r.invitation_id, r.attendance,
        r.attending_count, r.response_json, r.submitted_at
        FROM responses r JOIN invitations i USING (invitation_id)
        ORDER BY r.submitted_at DESC`);
      res.statusCode = 200;
      return res.end(JSON.stringify({ ok: true, headers: SHEET_HEADERS, rows: sheetRows(result.rows) }));
    } catch {
      console.error('RSVP_SHEET_EXPORT_FAILURE');
      res.statusCode = 503;
      return res.end(JSON.stringify({ ok: false }));
    }
  };
}

export default createExportHandler();
