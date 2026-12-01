# Live Neon RSVP to Google Sheet

The website keeps Neon as the only RSVP writer. A successful live submission calls a separate Google Apps Script web app, which refreshes a managed `Live RSVP` tab from an authenticated, read-only Vercel export. The web app also runs a five-minute catch-up trigger. A Google outage cannot undo a committed RSVP; the next catch-up rebuilds the tab. Deleting a Neon response removes it from the tab on the next refresh. Existing sheet tabs are untouched.

Target spreadsheet: `https://docs.google.com/spreadsheets/d/1-eI4g0jf_ZimGTV_q66rk_LaYQ4AKRfk8FKmETiIPGs/edit`

## Owner setup

1. Create a **new standalone Apps Script project** at `script.google.com`. Paste the entire `apps-script/SheetSync.gs` file into its `Code.gs`. Do not paste it into the historical RSVP writer, which has its own `doPost`.
2. In the new script's Project Settings > Script Properties, set:
   - `SPREADSHEET_ID`: `1-eI4g0jf_ZimGTV_q66rk_LaYQ4AKRfk8FKmETiIPGs`
   - `RSVP_EXPORT_URL`: `https://micko-christine.vercel.app/api/rsvp-export`
   - `SHEET_SYNC_SECRET`: the same private 32+-character random value used in the Vercel Production environment. Store it in a private local file or password manager. Never paste it into chat or Git.
3. Deploy the standalone script as **Web app**, executing **as me** with access **Anyone**. The endpoint is protected by `SHEET_SYNC_SECRET`. Copy the `/exec` URL; the Vercel Production variable `SHEET_SYNC_WEBHOOK_URL` must be that URL.
4. Add Vercel Production environment variables `SHEET_SYNC_SECRET` and `SHEET_SYNC_WEBHOOK_URL` and redeploy. These are server-only variables; never prefix them with `VITE_`.
5. In Apps Script, run `syncLiveRsvp` once and authorize spreadsheet and external request permissions. Run `installLiveRsvpCatchup` once. Confirm a `Live RSVP` tab appears with separate mobile, activities, special requests, and message columns. Trigger executions run under the account that installed them.
6. Test the webhook with a **manual script run**, not a real guest submission: use Apps Script's `syncLiveRsvp` and compare counts with a read-only Neon response count. Then verify new real submissions appear promptly and that the five-minute catch-up succeeds. Do not create dummy responses in production.

The export URL returns guest data only when called with `Authorization: Bearer <SHEET_SYNC_SECRET>`. Without the secret it returns 401 (or 503 while unconfigured). The public RSVP API never returns this export. The managed tab is overwritten on every refresh, so make manual edits in another tab. Keep spreadsheet sharing private because it contains phone numbers and guest messages.

If the production `*.vercel.app` domain is changed later, update `RSVP_EXPORT_URL` in Script Properties and the allowlisted URL in `apps-script/SheetSync.gs` together.
