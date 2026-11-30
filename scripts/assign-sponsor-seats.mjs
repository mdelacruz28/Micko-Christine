import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getPool, postgresDatabase } from '../server/database.js';
import { assignSponsorSeats } from '../server/sponsorSeats.js';

export async function main(args = process.argv.slice(2), env = process.env) {
  const [file, flag, digest] = args;
  if (!file || (flag && flag !== '--apply') || (flag === '--apply' && !digest) || args.length > 3) {
    throw new Error('Usage: node scripts/assign-sponsor-seats.mjs private-rsvp/principal-sponsors.json [--apply REVIEW_DIGEST]');
  }
  if (flag === '--apply' && env.RSVP_SPONSOR_ASSIGN_ALLOWED !== 'true') throw new Error('Set RSVP_SPONSOR_ASSIGN_ALLOWED=true for a reviewed assignment');
  const names = JSON.parse(await readFile(file, 'utf8'));
  if (Array.isArray(names) && names.some(Array.isArray)) throw new Error('Sponsor pairs are now two named, individual one-seat invitations. Use add-missing-guests.mjs instead.');
  if (!env.RSVP_DATABASE_URL && !env.DATABASE_URL) throw new Error('A private Neon database connection is required');
  const pool = getPool(env);
  try {
    const result = await assignSponsorSeats(postgresDatabase(pool), names, { apply: flag === '--apply', reviewedDigest: digest });
    console.log(JSON.stringify(result));
    return result;
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
