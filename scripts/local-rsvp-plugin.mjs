import { readFile } from 'node:fs/promises';
import { createHandler } from '../api/rsvp.js';

export function localRsvpPlugin() {
  return {
    name: 'local-rsvp-preview',
    apply: 'serve',
    async configureServer(server) {
      const { localBackend } = await import('../tests/helpers/neon.mjs');
      const { addMissingGuests } = await import('../server/additiveGuests.js');
      const { assignSponsorSeats } = await import('../server/sponsorSeats.js');
      const backend = await localBackend();
      let loaded = 'dummy invitation';
      try {
        const guests = JSON.parse(await readFile(new URL('../private-rsvp/updated-guests.json', import.meta.url), 'utf8'));
        const pairs = JSON.parse(await readFile(new URL('../private-rsvp/principal-sponsors.json', import.meta.url), 'utf8'));
        const twoSeatSponsors = JSON.parse(await readFile(new URL('../private-rsvp/two-seat-sponsors.json', import.meta.url), 'utf8'));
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
        const review = await addMissingGuests(database, guests, pairs);
        await addMissingGuests(database, guests, pairs, { apply: true, reviewedDigest: review.digest });
        const seatReview = await assignSponsorSeats(database, twoSeatSponsors);
        await assignSponsorSeats(database, twoSeatSponsors, { apply: true, reviewedDigest: seatReview.digest });
        loaded = `${guests.length} guests, ${pairs.length * 2} sponsors, ${twoSeatSponsors.length} with two seats`;
      } catch (error) {
        if (error.code !== 'ENOENT') {
          await backend.db.close();
          throw error;
        }
      }

      const handler = createHandler({ service: backend.call });
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] === '/api/rsvp') return void handler(req, res);
        next();
      });
      server.httpServer?.once('close', () => { void backend.db.close(); });
      server.config.logger.info(`Local RSVP preview ready (${loaded}; temporary in-memory data)`);
    }
  };
}
