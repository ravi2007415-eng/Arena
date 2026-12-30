# Web beta and deployment notes

Arena is linked to the existing Vercel project for `https://arena-9xxf.vercel.app`. Keep the web beta as the next stage; Android and Play Store packaging are deferred until the web workflow has been exercised.

Pushing to `main` may trigger a Vercel deployment when auto-deploy is enabled for the project. Confirm the deployed commit and `/api/health` after each push.

## Required production configuration

- `MONGODB_URI` — Atlas connection string
- `MONGODB_DB` — `arena`
- `ARENA_SESSION_SECRET` — at least 32 random bytes
- `NEXT_PUBLIC_SITE_URL` — the public production URL, never a localhost URL

## Optional production configuration

- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` — enable browser push notifications (for example `mailto:support@your-domain`). Without all three values the Settings page reports that push notifications are not configured. Web Push requires HTTPS.
- `CRON_SECRET` — bearer token required by `GET /api/reminders`. Configure a scheduler (for example a Vercel Cron job or external uptime scheduler) to request `/api/reminders` with `Authorization: Bearer <CRON_SECRET>`. The endpoint returns `401` without it. Due match reminders are also delivered lazily when signed-in clients poll `/api/activity`, so reminders still work without a scheduler while the app is in use.
- `STRIPE_TEST_SECRET` (test key `sk_test_…` only) and `ARENA_PUBLIC_ORIGIN` (public HTTPS origin) — enable test-mode tournament checkout. Checkout sessions are verified as test-mode, paid and in INR before an entry is created. This build never accepts live payments; do not configure a live key.
- `ARENA_TEST_CHECKOUT=1` — loopback-only simulated checkout for local development/tests. It is ignored when `STRIPE_TEST_SECRET` is set or `VERCEL` is present. Do not set it in production.

Use the Vercel production environment for these values. Do not put credentials in source files, command arguments, logs, or screenshots. When adding a secret with Vercel CLI, use its sensitive-secret mode and interactive entry; do not pass a secret with `--value`.

## Database readiness

Before a deployment, verify `/api/health` returns HTTP 200 and reports MongoDB connected and identifier indexes ready. The health request is read-only.

If `mongoConfigured` is true but `databaseConnected` is false, check the production project's runtime logs for `[Arena] MongoDB`. Connection, ping and index errors log a category at most once per minute per warm module instance. Check the matching production environment variables, Atlas cluster status, database user permissions, DNS and TLS availability, and network access from the deployment. Keep network access limited to approved sources. Redeploy after environment changes, then check `/api/health` and `/api/posts`. Index preparation cannot repair a failed connection.

For a fresh database, restrict public access until the owner has registered the first administrator. Concurrent initial signups are limited to one administrator by a unique sparse index.

The account indexes are:

- Case-insensitive unique email index: `uniq_profiles_email_ci`
- Unique normalized phone index: `uniq_profiles_phone_normalized`

`npm run db:prepare-profile-indexes` performs a read-only preflight. Do not use `--apply` unless the target database and reported conflicts have been reviewed and production changes are approved. Applying it can normalize existing email and phone fields.

## Local verification

```powershell
npm run lint
npm run build
npm test
npm run test:api
```

`test:api` uses only a temporary database on a loopback MongoDB server. The admin-only `GET /api/admin/support` returns up to 50 pending contacts and 50 pending deletion requests, oldest first. `PATCH /api/admin/support` with `{"kind":"contact","id":"<reference>"}` or `kind: "deletion"` closes one request. Retrying a closed reference returns the same `200` result. Anonymous and non-admin requests return `403`. Verify identity separately before handling any personal data request.

Mongo integration tests must use a separate database whose name includes `test` and differs from `MONGODB_DB`:

- `ARENA_TEST_MONGODB_URI`
- `ARENA_TEST_MONGODB_DB`

Never run write tests against the production database.

## Media and web beta checks

Organizer posts, including photos and videos, require administrator approval. Verify the moderation queue and confirm that logged-out users cannot view a pending file. Test a video seek on each target device. Uploads are limited to 4 MiB per file plus multipart form data. Ensure the hosting platform allows this request size and monitor database usage. MongoDB stores original files; the app does not transcode video.

Account deletion is permanent and self-service: a signed-in user confirms with their current password and `DELETE` on `/delete-account` (or `DELETE /api/account`), which erases the account and associated content and clears the session cookie. The last active administrator is blocked with `409` until another active administrator exists. Verify this flow only with disposable accounts, never a production user. The legacy `POST /api/account/delete-request` endpoint only queues a request and does not erase data.

Push notifications are optional and require the VAPID variables plus HTTPS. Verify subscription and delivery on a real device before release; service-worker and offline behaviour can be smoke-tested in Chrome DevTools.

Realtime calls and match broadcasts use browser WebRTC with direct peer connections and MongoDB-backed signaling (`/api/rooms`); no TURN relay is configured, so calls may fail on restrictive NAT/firewall networks. Calls are one-to-one (group threads show members only) and broadcasts allow up to seven viewers. Browsers require HTTPS (or localhost) and camera/microphone permission; `Permissions-Policy` allows both for Arena's own origin only. Verify on real devices and networks before promoting these features.

Tournament checkout is test-mode only: either Stripe test keys plus `ARENA_PUBLIC_ORIGIN`, or the loopback simulator. Production entry approval stays with the match organizer. Ground reservations use a unique ground/district/start index created on first listing and atomic booking updates.
