# Updated guests and principal sponsor pairs

The couple's private lists are Git-ignored: `private-rsvp/updated-guests.json` contains 61 guests, `private-rsvp/principal-sponsors.json` contains 20 sponsors, and `private-rsvp/two-seat-sponsors.json` names the ten sponsors approved for a companion seat. Those ten have two reserved seats each; the other ten have one, for 30 sponsor seats total. Existing records and responses are retained.

`npm run dev` and `npm run dev:sponsors` preview the approved seats with a temporary in-memory PostgreSQL database. Local test submissions never reach production or Google Sheets.

For production, run a dry review with a private Neon connection set in `RSVP_DATABASE_URL` or `DATABASE_URL`:

```powershell
node scripts/add-missing-guests.mjs
```

The dry review reports list counts, existing names, missing names, and a digest. It does not write to the database. Inactive, ambiguous, or unsupported invitations fail for manual inspection. Existing two-seat sponsors are accepted during later guest-list reviews.

After reviewing the counts, apply the exact digest in the same private environment:

```powershell
$env:RSVP_GUEST_IMPORT_ALLOWED='true'
node scripts/add-missing-guests.mjs --apply REVIEW_DIGEST
Remove-Item Env:RSVP_GUEST_IMPORT_ALLOWED
```

The import runs in one transaction under the RSVP control lock. It adds only missing names as active, individual one-seat invitations. A change in existing invitations, name mappings, or responses invalidates the review digest. It never updates or deletes existing records or responses. Re-running the dry review after an import should show `missing: 0`.

For a newly approved two-seat sponsor, review `private-rsvp/two-seat-sponsors.json` with `scripts/assign-sponsor-seats.mjs`, then apply its exact digest with `RSVP_SPONSOR_ASSIGN_ALLOWED=true`. That script only upgrades eligible, unanswered one-seat invitations and invalidates old lookup sessions. Do not add names to this private list without the couple's approval.
