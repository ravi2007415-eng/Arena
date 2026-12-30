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

Use the Vercel production environment for these values. Do not put credentials in source files, command arguments, logs, or screenshots. When adding a secret with Vercel CLI, use its sensitive-secret mode and interactive entry; do not pass a secret with `--value`.

## Database readiness

Before a deployment, verify `/api/health` returns HTTP 200 and reports MongoDB connected and identifier indexes ready. The health request is read-only.

The account indexes are:

- Case-insensitive unique email index: `uniq_profiles_email_ci`
- Unique normalized phone index: `uniq_profiles_phone_normalized`

`npm run db:prepare-profile-indexes` performs a read-only preflight. Do not use `--apply` unless the target database and reported conflicts have been reviewed and production changes are approved. Applying it can normalize existing email and phone fields.

## Local verification

```powershell
npm run lint
npm run build
npm test
```

Mongo integration tests must use a separate database whose name includes `test` and differs from `MONGODB_DB`:

- `ARENA_TEST_MONGODB_URI`
- `ARENA_TEST_MONGODB_DB`

Never run write tests against the production database.

## Media and web beta checks

Organizer posts, including photos and videos, require administrator approval. Verify the moderation queue and confirm that logged-out users cannot view a pending file. Test a video seek on each target device. Uploads are limited to 4 MiB per file plus multipart form data. Ensure the hosting platform allows this request size and monitor database usage. MongoDB stores original files; the app does not transcode video.

Account deletion is permanent and self-service: a signed-in user confirms with their current password and `DELETE` on `/delete-account` (or `DELETE /api/account`), which erases the account and associated content and clears the session cookie. The last active administrator is blocked with `409` until another active administrator exists. Verify this flow only with disposable accounts, never a production user. The legacy `POST /api/account/delete-request` endpoint only queues a request and does not erase data.

Push notifications are optional and require the VAPID variables plus HTTPS. Verify subscription and delivery on a real device before release; service-worker and offline behaviour can be smoke-tested in Chrome DevTools.
