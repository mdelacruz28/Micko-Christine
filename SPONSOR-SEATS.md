# Principal sponsor companion seats

The live Neon RSVP flow supports either one individual seat or two seats for a principal sponsor. A two-seat sponsor can RSVP alone or enter the full name of one companion. The primary sponsor's name is fixed by the invitation; the backend validates and stores both attending names. Declining records zero attendees. Other invitations stay at one seat.

The private, Git-ignored sponsor list is `private-rsvp/principal-sponsors.json`. It contains the ten names supplied by the couple. It is intentionally absent from repository source and deployments. The public Entourage placeholder names are not used to assign seats.

For a safe local preview, run `npm.cmd run dev:sponsors` and open `http://127.0.0.1:1012`. The ten sponsor names are loaded into a temporary in-memory PostgreSQL database with two seats each. This preview uses `/api/rsvp` and never connects to production or Google Sheets. Stop and restart the command to clear demo responses. Ordinary `npm run dev` still uses `.env.local`, which currently points to the old Google Apps Script URL and cannot preview the new Neon sponsor flow.

Assignment requires the production code to be deployed first and a private Neon connection in `RSVP_DATABASE_URL` or `DATABASE_URL`. A dry run checks every listed name against exactly one active, unanswered, one-seat invitation with one matching primary lookup name. It prints only counts and a review digest; no guest names or connection string are logged.

```powershell
node scripts/assign-sponsor-seats.mjs private-rsvp/principal-sponsors.json
```

Review the returned `count`, `pending`, and `alreadyAssigned` values. If the records match, apply the exact digest in the same private environment:

```powershell
$env:RSVP_SPONSOR_ASSIGN_ALLOWED='true'
node scripts/assign-sponsor-seats.mjs private-rsvp/principal-sponsors.json --apply REVIEW_DIGEST
Remove-Item Env:RSVP_SPONSOR_ASSIGN_ALLOWED
```

The assignment is one transaction. A changed list or invitation state invalidates the digest. Existing responses are never changed. Updated invitations increment `code_version`, so any old RSVP session must start lookup again. After assignment, verify a sponsor lookup returns `reservedSeats: 2` and an ordinary guest still returns `reservedSeats: 1` without submitting a real response.
