# ClientChase

ClientChase helps bookkeepers, accountants, and web designers collect documents from clients. You send one checklist link. Clients upload files without creating an account. Day 3, Day 7, and Day 14 reminders chase whatever is still missing.

Owners sign in with email and password. Each account only sees its own workspace. Client portal routes are keyed only by an unguessable magic token and do not require a login.

## What you can do

- Open `/` for the product pitch and Solo $15/mo / Firm $29/mo pricing.
- Create an account at `/signup` or sign in at `/login`.
- Open `/dashboard` to search, filter, archive, and export requests in your workspace.
- Open `/settings` for live setup health, a test email, a workspace reminder run, billing, and the audit log.
- Create a request from a template or a custom checklist. Each request gets a magic link at `/r/<token>`, with an optional expiration date.
- Revoke or regenerate a magic link from the request page. Old tokens stop working immediately.
- Send that magic link to the client, or copy it.
- Open `/templates` to view, edit, duplicate, or create reusable checklists.
- Open a magic link to upload PDFs, images, CSVs, and office documents, add a note, or replace a file.
- Preview Day 3 / 7 / 14 reminder copy. When `RESEND_API_KEY` is unset, sends are logged as simulated and the UI says no email was delivered.

Sample requests are labeled Demo, including Harborline Coffee Co. and Brightleaf Studio. Demo rows are created only when a workspace has no templates and no requests yet. Later visits do not wipe real data.

## Run locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) and create an account.

When `DATABASE_URL` is absent, the app uses PGlite in `.pglite/`. Uploaded files stay in that database so a refresh still shows them. Production on Netlify requires Neon Postgres and never falls back to a simulated viewer.

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run db:migrate
```

## Netlify and Neon Postgres

Production is the Netlify site [https://clientchase-fef9.netlify.app](https://clientchase-fef9.netlify.app), deployed from this repo's `main` branch. `netlify.toml` sets:

- Build: `npm run build`
- Publish directory: `.next`
- Node: `22`

`npm run build` still succeeds when `DATABASE_URL` is absent. `npm run db:migrate` and runtime startup apply pending migrations when a database URL is present. Health check: `GET /api/health`.

Set these on the Netlify project, with Functions scope so the Next.js runtime and the scheduled reminder function can read them:

- `DATABASE_URL`: Neon pooled connection string, including `sslmode=require`
- `APP_BASE_URL`: the public `https://` site URL, currently `https://clientchase-fef9.netlify.app`
- `SESSION_SECRET`: required in production
- `CLIENTCHASE_REMINDERS_SECRET`: bearer secret for `POST /api/reminders/run`
- `RESEND_API_KEY`: optional until live email is ready
- `EMAIL_FROM`: optional custom sender
- Polar and S3 variables: optional until those services are connected
- `DATABASE_URL_UNPOOLED`: optional direct Neon URL for migrations

`AUTH_MODE` defaults to `standalone`. Leave it unset, or set `AUTH_MODE=standalone`, so owners sign in with email and password on this Netlify site. `ALLOW_PUBLIC_SIGNUP=false` closes new account creation.

A custom domain is optional. The `netlify.app` URL is enough for owner pages, client magic links, and the daily reminder schedule.

## Managed Postgres

- `001_init.sql` creates the original checklist tables.
- `002_workspaces.sql` adds `workspaces` (`plan` is `demo`, `solo`, or `firm`), scopes templates, requests, uploads, and reminder logs to a workspace, and adds email delivery columns.
- `003_production.sql` adds magic-link expiry and revoke, archive, audit logs, rate limits, reminder run history, Polar webhook events, and storage backend columns.
- `004_auth.sql` adds `users` and `sessions`.
- `scripts/migrate.mjs` applies new files once, inside a transaction, and records them in `schema_migrations`.

Uploads are stored as Postgres `bytea` unless all of `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_REGION` are set. Optional `S3_ENDPOINT` points at an S3-compatible host such as R2. Missing S3 settings never invent credentials.

## Owner accounts and client links

Unauthenticated owner pages redirect to `/login`. Owner APIs return `401`. Passwords are hashed with scrypt and a per-user salt. Session tokens are random, stored hashed, and sent in an `HttpOnly` `SameSite=Lax` cookie (`Secure` on HTTPS).

`/r/[token]` and the portal upload, note, and file APIs look up the request by magic token only. Revoked or expired tokens fail closed.

Downloads are served as attachments with `X-Content-Type-Options: nosniff`. Uploads are checked by extension, MIME type, and file content.

Magic links, portal URLs, and Polar return URLs use `APP_BASE_URL`, then forwarded host headers, then the request origin.

## Email and the reminder runner

- `RESEND_API_KEY`: Resend API key. Create it at [resend.com](https://resend.com).
- `EMAIL_FROM`: optional sender, for example `ClientChase <documents@your-domain.com>`. If it is unset, the app uses Resend's documented sandbox sender `ClientChase <onboarding@resend.dev>`. That sender has no verified custom domain and can only deliver to the Resend account owner until you verify a domain. The settings page and server logs say so.
- `CLIENTCHASE_REMINDERS_SECRET`: bearer secret for the cron runner.

When `RESEND_API_KEY` is unset, magic-link and reminder actions write a log row with status `simulated` and the UI says the email was not sent.

When the key is set, the app calls Resend, stores the message id, and logs `sent` or `error`. Failures are shown as failures.

`POST /api/reminders/run` scans open requests and sends the earliest due Day 3, Day 7, or Day 14 stage that has not already been sent. It never sends the same stage twice, and it stops when a request is complete. Call it with:

```bash
curl -X POST "$APP_URL/api/reminders/run" \
  -H "Authorization: Bearer $CLIENTCHASE_REMINDERS_SECRET"
```

The owner can also run the same idempotent check for one workspace from `/settings`. That button uses the signed-in session, not the cron secret.

Production does not need an external cron, assistant, or Grok Bot job. Netlify Scheduled Functions run `reminders-daily` once a day on the published deploy:

- Cron: `30 2 * * *` (UTC)
- Local time: 8:00 AM Asia/Colombo
- UTC time: 02:30 UTC

Asia/Colombo is UTC+05:30 all year, so that clock time does not shift with daylight saving. The scheduled function reads `CLIENTCHASE_REMINDERS_SECRET` from the Netlify environment and `POST`s `/api/reminders/run` on this site. The existing bearer endpoint and its auth stay in place.

Scheduled functions run only on published production deploys. Deploy Previews do not fire the daily timer. After a production deploy, confirm the schedule like this:

1. Open the Netlify project **Functions** tab and select `reminders-daily`. It should show a **Scheduled** badge and the next run time.
2. Click **Run now** to invoke the same check immediately.
3. Open `/settings` in a workspace. **Automated reminders** should show a new `cron` run with the scan counts.

A stage is due when the request is at least 3, 7, or 14 days old. Each runner pass sends at most one due stage per request, so a missed day catches up without sending three emails at once.

## Polar billing

Pricing on the landing page is $15/mo Solo and $29/mo Firm. Checkout stays disconnected until these optional environment variables are all set:

- `POLAR_ACCESS_TOKEN`
- `POLAR_WEBHOOK_SECRET`
- `POLAR_PRODUCT_SOLO_ID`
- `POLAR_PRODUCT_FIRM_ID`
- `POLAR_SERVER` optional: `sandbox` or `production` (default `production`)

When they are set, `/settings` and the landing pricing buttons create a real Polar checkout session. Polar webhooks are signature-checked, stored once per event id, and used to write `workspaces.plan`. When they are unset, the UI says **Billing not connected yet** and no charge is created.

Plan limits:

- `demo`: 10 active requests, 10 templates
- `solo`: 75 active requests, 30 templates
- `firm`: 400 active requests, 150 templates

## Notes

- Do not put real client financial documents in the demo until storage, email, and public client-link hosting are production-ready.
- Local PGlite data is only for development. Production data lives in Neon Postgres.
- Rate limits use Postgres when `DATABASE_URL` is set, and an in-memory fallback only for local PGlite.
