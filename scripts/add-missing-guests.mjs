import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getPool, postgresDatabase } from '../server/database.js';
import { addMissingGuests } from '../server/additiveGuests.js';

export async function main(args = process.argv.slice(2), env = process.env) {
  const [flag, digest] = args;
  if (args.length > 2 || (flag && flag !== '--apply') || (flag === '--apply' && !digest)) throw new Error('Usage: node scripts/add-missing-guests.mjs [--apply REVIEW_DIGEST]');
  if (flag === '--apply' && env.RSVP_GUEST_IMPORT_ALLOWED !== 'true') throw new Error('Set RSVP_GUEST_IMPORT_ALLOWED=true for a reviewed import');
  if (!env.RSVP_DATABASE_URL && !env.DATABASE_URL) throw new Error('A private Neon database connection is required');
  const guests = JSON.parse(await readFile(new URL('../private-rsvp/updated-guests.json', import.meta.url), 'utf8'));
  const pairs = JSON.parse(await readFile(new URL('../private-rsvp/principal-sponsors.json', import.meta.url), 'utf8'));
  const pool = getPool(env);
  try {
    const result = await addMissingGuests(postgresDatabase(pool), guests, pairs, { apply: flag === '--apply', reviewedDigest: digest });
    console.log(JSON.stringify(result));
    return result;
  } finally { await pool.end(); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
