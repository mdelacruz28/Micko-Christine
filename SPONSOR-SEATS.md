# Updated guests and principal sponsor pairs

The couple's private lists are Git-ignored: `private-rsvp/updated-guests.json` contains 61 guests, and `private-rsvp/principal-sponsors.json` contains ten ordered pairs (20 sponsors). Each named person gets one RSVP invitation and one seat, for two seats per pair. Existing records and responses are retained. The prior companion-name, two-seat invitation flow must not be assigned to these named sponsor pairs.

`npm run dev:sponsors` previews the 20 sponsor names locally with one seat each. It uses a temporary in-memory PostgreSQL database and never contacts production or Google Sheets.

For production, run a dry review with a private Neon connection set in `RSVP_DATABASE_URL` or `DATABASE_URL`:

```powershell
node scripts/add-missing-guests.mjs
```

The dry review reports list counts, existing names, missing names, and a digest. It does not write to the database. If any existing name has an inactive, ambiguous, or non-individual invitation, the review fails for manual inspection. In particular, any prior two-seat sponsor invitation must be resolved without changing an existing response.

After reviewing the counts, apply the exact digest in the same private environment:

```powershell
$env:RSVP_GUEST_IMPORT_ALLOWED='true'
node scripts/add-missing-guests.mjs --apply REVIEW_DIGEST
Remove-Item Env:RSVP_GUEST_IMPORT_ALLOWED
```

The import runs in one transaction under the RSVP control lock. It adds only missing names as active, individual one-seat invitations. A change in existing invitations, name mappings, or responses invalidates the review digest. It never updates or deletes existing records or responses. Re-running the dry review after an import should show `missing: 0`.
