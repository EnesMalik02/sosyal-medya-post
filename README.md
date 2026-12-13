# Node.js + React workspace

An Express API and a React SPA sharing one typed contract, with PostgreSQL.
A new workspace opens on a temporary start page (`frontend/src/app/start-page/`)
that tells the person, in Turkish or English, that their site will take shape
there and how to begin. It checks `GET /api/health` and shows no technical
detail. The first product screen replaces it. The Notes API
(`/api/notes`) exercises the whole path behind it: route → service →
repository → database. The page does not show it; `frontend/src/features/notes`
keeps its UI as a reference feature. `AGENTS.md` describes the architecture and
the rules every change follows; `.komuta/CONTEXT.md` records the project's
goal, decisions and next steps.

It also ships the parts most small-business sites need: business details
(`/api/settings`), an owner-only admin panel at `/admin` whose owner chooses
their own password on the first visit, a contact form with an inbox, a reusable status
list for orders or reservations, and draft legal pages under `/legal/` filled
from the business details. The legal pages are drafts for an expert to review;
they do not make a site compliant. Nothing sends e-mail, SMS or payments.

## Development

The hosted sandbox supplies its own development `DATABASE_URL`. Locally, point
`DATABASE_URL` at your own PostgreSQL database. Only the API reads it.

```sh
npm ci
python3 scripts/dev.py
```

`scripts/dev.py` applies pending migrations from `backend/migrations/`, then
supervises the API on loopback port 8000 and Vite on port 5173. Vite proxies
`/api` to the API and accepts the exact `SANDBOX_PREVIEW_HOST` supplied by
Komuta. Frontend changes hot-reload; API changes restart the API.
If the API crashes and stops answering HTTP for two minutes, the development
command exits so the workspace reports the stopped server; fix the error and
restart development. The supervisor checks this with `GET /__komuta/dev-supervisor`
every few seconds (any status counts); keep that path out of rate limits and
session middleware.

## Quality gate

```sh
npm run check
```

`check` first waits until `npm ci` has installed `node_modules` (inside a
Komuta sandbox it waits for the workspace setup, then asks you to wait until
the workspace is Ready), then runs TypeScript for every workspace, ESLint,
Prettier, duplicate-code detection (jscpd) and the API (node:test) and UI
(Vitest) tests. Run it before every save to GitHub.

## Database changes

Add a new numbered SQL file to `backend/migrations/` for every schema change.
Never edit or delete a migration that has already run, and never drop user
data. `npm run migrate` applies pending migrations.

## Production

`npm run build` builds the frontend; it does not publish anything. The root
`Dockerfile` builds one production image: with `NODE_ENV=production` the API
also serves `frontend/dist` (any non-`/api` page request gets `index.html`).
The container applies pending migrations before it starts listening on port
8000 and exits with an error when the database is unreachable; it never seeds
demo data. `komuta.yaml` describes the published service for Komuta.
Production needs its own database, environment and an approved Komuta release.
The development preview is protected by Komuta's preview gateway; the only
login is the site owner's admin panel.

## Admin panel

The owner creates the admin account once, in the preview, by choosing an
e-mail address and a password at `/admin`. No code or setting is needed:

- In the hosted preview (`SANDBOX_PREVIEW_HOST` set) setup opens only for
  requests the preview gateway marks with `X-Komuta-Preview-Owner: 1`, which it
  adds only to the owner's own session and never to share links. Locally, on a
  loopback `HOST`, setup is open. On a published site (`NODE_ENV=production`)
  setup is always closed.
- When the owner creates the account or signs in in the preview, the API keeps
  the e-mail address and the password hash in `.komuta/admin-owner.json`. It is
  git-ignored and stays in the workspace. When the site is published, Komuta's
  publish kit passes them to production as `ADMIN_OWNER_EMAIL` and
  `ADMIN_OWNER_PASSWORD_HASH` (in `komuta.yaml`). While the production database
  has no admin, the API creates this one, so the owner signs in there with the
  same details. It never replaces an admin who already exists.
- If the site is published before the owner set up the panel, the published
  panel says so. The owner sets it up in the preview and publishes again.
