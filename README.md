# Arena

Arena is a bilingual, mobile-first sports community for match notices, photos and video highlights across Tamil Nadu.

## Stack

- Next.js 16, React 19, TypeScript
- Tailwind CSS 4
- MongoDB Atlas
- Lucide icons

## Local development

```powershell
npm install
npm run dev:local
```

`dev:local` prepares the required account indexes (only when `MONGODB_URI` points to a local MongoDB server) and then starts Next.js. For a remote database such as MongoDB Atlas, run `npm run dev` after preparing indexes as described below.

Configure `MONGODB_URI`, `MONGODB_DB`, and `ARENA_SESSION_SECRET` in `.env.local`. `MONGODB_DB` is required. `ARENA_SESSION_SECRET` must contain at least 32 bytes. Do not commit `.env.local` or paste its values into logs or issue reports.

Optional services:

- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` — enable browser push notifications (generate a pair with `npx web-push generate-vapid-keys`). Without these keys the Settings toggle reports that push notifications are not configured. Push requires HTTPS in production.
- `CRON_SECRET` — protects `GET /api/reminders`, which turns due match reminders into notifications and push messages. Call it from a scheduler with `Authorization: Bearer <CRON_SECRET>`. Due reminders are also delivered opportunistically when a signed-in client polls `/api/activity`.
- `STRIPE_TEST_SECRET` (a `sk_test_…` key) and `ARENA_PUBLIC_ORIGIN` (the HTTPS origin players use, for redirect URLs) — enable test-mode tournament checkout through Stripe Checkout. Live keys are rejected and no real money is collected. Without these values, organizers cannot publish paid tournament registrations (`503`).
- `ARENA_TEST_CHECKOUT=1` — local-only checkout simulator for development and API tests. It is honored only without `STRIPE_TEST_SECRET`, outside Vercel, and for `localhost`/`127.0.0.1` requests; the UI labels the payment as a test and confirms the simulated charge before registering. Never enable it on a public deployment.

The app uses `/en` for English and `/ta` for Tamil. The default database name is `arena`.

The first account created on an empty database is assigned the `admin` role so a fresh installation can review notices and use the admin dashboard. All later accounts start as `organizer`. Client-supplied `role` and `verified` fields are ignored during registration.

## Checks

```powershell
npm run lint
npm run build
npm test
npm run test:api
```

`test:api` requires a built app and a local MongoDB server on `127.0.0.1:27017` (override the port with `ARENA_TEST_MONGO_PORT`). It starts a separate Next.js process, uses a random test database, then drops that database. It checks the API methods declared under `app/api`, including concurrent signup, privacy, media, messaging, moderation, support and cleanup. Browser push delivery requires a separate device test.

The optional Mongo integration suite requires a separate test database through `ARENA_TEST_MONGODB_URI` and `ARENA_TEST_MONGODB_DB`. It must not use the production database.

## Database readiness

`/api/health` is read-only. It checks MongoDB connectivity and the account identifier indexes. It returns HTTP 200 only when the database is connected and both unique indexes are ready; otherwise it returns HTTP 503.

The profile index script is a dry run by default:

```powershell
npm run db:prepare-profile-indexes
```

Applying the migration normalizes existing profile identifiers and creates unique indexes. It requires explicit confirmation:

```powershell
npm run db:prepare-profile-indexes -- --apply --confirm-production
```

Review the dry-run counts and confirm the target database before applying it. The script never deletes profiles.

## Current web workflow

- Signup, login, logout, sessions, profile editing, saved notices, reports, and contact submissions use MongoDB.
- The public feed includes approved notices, photos and videos. Organizer submissions remain pending until approved from the admin dashboard (`/en/admin`). Admin submissions publish immediately.
- Create accepts one JPEG, PNG, WebP, MP4 or WebM file up to 4 MiB per post. Approved videos also appear in Reels. Playback depends on browser codec support. Arena stores original bytes in the MongoDB post document, so storage costs include media. The app does not transcode files or remove embedded metadata.
- `GET /api/posts` returns match notices. Use `?type=feed` for all post types or `?type=reels` for videos. Feed and reels default to 18 posts per page, with a maximum `limit` of 100. Pass the returned `cursor` as a URL-encoded query parameter for the next page until it is null or absent. Files are served separately from `/api/posts/{id}/media` with visibility checks and byte-range support.
- The sun/moon control saves the device's theme in browser storage. The More menu offers English and Tamil.
- Likes, comments, comment likes and replies, follows, notifications, stories, and direct messages are persisted in MongoDB.
- Likes, comments, and new saves require a published post. `GET /api/saved?include=posts` returns the signed-in user's saved IDs and the published posts among their latest 100 saves. A post can still appear in Saved after it leaves the home feed.
- Chats and comment threads show up to 200 of the latest messages or comments, in chronological order. Older entries remain in MongoDB.
- Public profiles live at `/{locale}/u/{id-or-@username}`. Signed-in visitors can follow or unfollow, request access to private accounts, restrict, and block or unblock other players. Private profiles only show posts and details to accepted followers. The owner's profile adds Connections & highlights (followers, following, requests, blocked), followers-only messaging and profile highlights.
- Post authors can edit, publish drafts, archive, restore, and delete their own posts from the post page; own-profile tabs list Posts, Reels, Saved, Drafts, and Archive.
- Messaging uses Server-Sent Events at `/api/messages/stream` for the open thread, with a polling fallback. Read receipts, a typing indicator, 4 MiB media attachments, and shared-post links are supported.
- Settings control message privacy (`everyone`, `followers`, `nobody`), notification preferences, password change (`POST /api/account/password`), and optional browser push notifications. Message privacy is enforced when starting and sending messages.
- Browser push notifications subscribe through the Settings toggle when VAPID keys are configured. Logging out or deleting the account removes the server-side subscription for that browser.
- The sports hub at `/{locale}/sports` requires a signed-in account. It covers teams and join requests, match registration and reminders, tournaments, results, and standings. Sports APIs return `401` to anonymous callers.
- Account deletion is permanent and self-service. `/delete-account` (linked from Settings) requires a signed-in session, the current password, and typing `DELETE`, then calls `DELETE /api/account`. It erases the profile, posts, media, comments, likes, saves, stories, messages, teams, entries, reminders, notifications, and push subscriptions, then signs the browser out. The last active administrator cannot be deleted (`409`) until another active administrator exists.
- `/contact` sends support messages to the admin inbox. The account deletion help option uses `POST /api/account/delete-request`. Administrators can verify users, review reports, and close support requests. Closing a request leaves the account intact. Requests require manual follow-up.
- Stories accept text, stickers, a 4 MiB image/video file, an image URL, polls, quizzes (one attempt, correct answer revealed after voting), questions and a countdown timer. They expire after 24 hours, and authors can keep them as profile highlights with their styling. OTP/Google sign-in and password reset are not enabled.
- Reels and video posts open “Music, filters & transitions” in the Create form: join up to several clips, pick one of three locally synthesized music loops (or keep original audio), apply a filter and transition, then export a 0.2–60 s WebM/MP4 of at most 4 MiB in the browser before uploading. Videos are not transcoded on the server.
- Messages support direct and group chats (2–9 additional members, 60-character group name), 4 MiB photo/video/voice attachments, reactions, replies, editing and unsend. Voice notes record for up to 60 seconds. Direct threads add audio/video calls over WebRTC (direct peer connections, no TURN relay configured); group threads do not offer calls. Match pages can start a live WebRTC broadcast for up to seven viewers through the same signaling room.
- The feed ranking adds author/sport diversity within its ranking window; Discover trends are weighted by the viewer's sports, districts, followed authors and recent activity.
- Profiles show verified badges and player statistics/achievements aggregated from organizer-recorded score lines in completed matches. The Sports hub adds scouting (available players, squad invitations), ground availability with one-hour India Standard Time reservations, detailed scorecards, match commentary, player leaderboards, and test-mode tournament registration checkout.
- The web app is installable as a PWA: `public/sw.js` provides an offline fallback (`/offline`), install and update banners, and touch pull-to-refresh.

## Main routes

- `/en`, `/ta` — sports feed, stories, match filters and sports hub shortcuts
- `/en/reels`, `/ta/reels` — vertical video feed
- `/en/explore`, `/ta/explore` — explore page
- `/en/sports`, `/ta/sports` — teams, tournaments, registrations, results and standings (signed in)
- `/en/messages`, `/ta/messages` — realtime direct messages
- `/en/notifications`, `/ta/notifications` — notifications page
- `/en/profile`, `/ta/profile` — profile, connections, highlights and post library
- `/en/u/[id]`, `/ta/u/[id]` — public profile by id, username or `@username`
- `/en/post`, `/ta/post` — organizer publishing route
- `/en/post/[id]`, `/ta/post/[id]` — post detail, comments and author post tools
- `/en/settings`, `/ta/settings` — account, privacy, notification and push settings
- `/en/admin`, `/ta/admin` — admin moderation dashboard
- `/privacy`, `/delete-account`, `/offline` — privacy policy, permanent account deletion and PWA offline page

### Sports photography

The local WebP files under `public/sports` are resized [Unsplash](https://unsplash.com/license) photos for the sports filters, welcome slides and match backgrounds:
[athletics](https://images.unsplash.com/photo-1461896836934-ffe607ba8211),
[badminton](https://images.unsplash.com/photo-1626224583764-f87db24ac4ea),
[basketball](https://images.unsplash.com/photo-1546519638-68e109498ffc),
[cricket](https://images.unsplash.com/photo-1531415074968-036ba1b575da),
[football](https://images.unsplash.com/photo-1579952363873-27f3bade9f55),
[running](https://images.unsplash.com/photo-1552674605-db6ffd4facb5),
[stadium](https://images.unsplash.com/photo-1540747913346-19e32dc3e97e),
[tennis](https://images.unsplash.com/photo-1554068865-24cecd4e34b8),
[volleyball](https://images.unsplash.com/photo-1547347298-4074fc3086f0).
