# Renewal Pipeline

Tracks commercial insurance renewals for Contractor Insurance Pros: accounts, milestones, days to expiration, and
archived renewals.

- Live: https://behr-pipeline.vercel.app (Vercel publishes `main` automatically)
- React 18 with Create React App. No Next.js, no router, no Supabase library.

## How it works

| File | Job |
|---|---|
| `src/App.jsx` | The whole interface, plus milestone rules and spreadsheet import |
| `src/LoginGate.jsx` | Team password screen |
| `src/api.js` | Browser calls to `/api/data`, save queue, 20-second refresh |
| `api/login.js` | Checks `TEAM_PASSWORD`, sets the signed cookie |
| `api/data.js` | The only route to the database. Lists the allowed tables, actions and columns |
| `api/_lib/session.js` | Signs and checks the login cookie |

Files in `api/` are Vercel functions written as CommonJS (`require`, `module.exports`). Keep them that way.

Vercel settings: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `TEAM_PASSWORD`, `SESSION_SECRET` (32+ characters).

## Things that will bite you

- **A new column needs three edits:** the database, the `columns` list in `api/data.js`, and `dbToAccount` /
  `accountToDb` in `App.jsx`. Miss the list and saves fail with "Invalid data".
- **Dates:** expiration dates are calendar dates like `2027-03-01`. Always use `parseDay`, `formatDay` and
  `getDaysOut`. `new Date("2027-03-01")` shows the day before in US time zones.
- `tasks` and `renewal_history` are saved as JSON text inside a jsonb column. Reading code handles both forms.
- Notes save on every keystroke. The queue in `src/api.js` keeps saves in order, and the refresh skips a round
  while a save is running. Do not remove either, or typing gets lost.
- The app does not delete archived accounts, and the server does not allow it.

## Who you are working with

Jonathan owns the agency and is not a developer. Explain changes in plain English, skip jargon, and give
exact click-by-click steps when he has to do something himself. If an idea has a problem, say so.

## Security rules (do not break these)

These apps used to let the browser talk straight to Supabase, which left client data open to anyone with the
public key. That was closed on December 22, 2026. Keep it closed:

1. **The browser never talks to Supabase.** All data goes through `/api/data`, which check the login first.
2. **Never** grant `anon` or `authenticated` access to a table, add an allow-all policy, or turn off Row-Level
   Security. "RLS enabled, no policy" in the Security Advisor is intended: it means server only.
   If you see `permission denied for table`, the fix is in the server code, not the database permissions.
3. **Never** put `SUPABASE_SECRET_KEY`, `SESSION_SECRET` or `TEAM_PASSWORD` in client code, in a file in this repo, in
   logs, or in a variable starting with `NEXT_PUBLIC_`, `VITE_` or `REACT_APP_`. Never ask for them in chat.
4. Every new server route must check `isSignedIn` before doing anything else.
5. New tables: enable RLS and `revoke all ... from anon, authenticated` in the same script that creates them.

## Ask Jonathan first

- Anything that changes the live database: tables, permissions, or bulk edits and deletes. Show the SQL, say what
  it does in plain English, make sure there is a backup and an undo, then wait for a clear yes.
- Anything that changes sign-in or deletes features.
- Merging or pushing to `main`. **`main` publishes to the live site within minutes**, and the team uses it daily.
  Work on a branch, show him the change, then ask.

## Shared database

Supabase project `fkrkdkizdgrwvmmnlacz` is shared by Pipeline (`accounts`, `archived_accounts`), Policy Tracker
(`policies`) and SOP Library (`sops`, `sop_config`). There is no separate test database, so previews and local
runs that have the real key change real client data. This app uses only `accounts` and `archived_accounts`. Leave the other tables alone,
including the `acr` schema, which belongs to a separate project.

Settings are set for Production only, so sign-in does not work on Vercel preview links. Test with made-up data
and a stand-in database, never with real client records.

## Before you call a change done

`npm install && CI=true npm run build`, then check in a browser: sign in, add an account, type a note quickly,
refresh and confirm the note is complete, tick a milestone, archive, delete.
