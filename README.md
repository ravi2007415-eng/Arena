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

The app uses `/en` for English and `/ta` for Tamil. The default database name is `arena`.

The first account created on an empty database is assigned the `admin` role so a fresh installation can review notices and use the admin dashboard. All later accounts start as `organizer`. Client-supplied `role` and `verified` fields are ignored during registration.

## Checks

```powershell
npm run lint
npm run build
npm test
```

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
- The existing `GET /api/posts` endpoint returns match notices. Use `?type=feed` for all post types or `?type=reels` for videos. The latest 100 records are returned. Files are served separately from `/api/posts/{id}/media` with visibility checks and byte-range support.
- The sun/moon control saves the device's theme in browser storage. The More menu offers English and Tamil.
- Likes, comments, follows, notifications, stories, and direct messages are persisted in MongoDB.
- Likes, comments, and new saves require a published post. `GET /api/saved?include=posts` returns the signed-in user's saved IDs and the published posts among their latest 100 saves. A post can still appear in Saved after it leaves the home feed.
- Chats and comment threads show up to 200 of the latest messages or comments, in chronological order. Older entries remain in MongoDB.
- Settings control message privacy (`everyone`, `followers`, `nobody`) and notification preferences; message privacy is enforced when starting and sending messages.
- Account deletion currently records a request; it does not yet delete the account and associated data.
- Stories accept text and image URLs. OTP/Google sign-in and password reset are not enabled.

## Main routes

- `/en`, `/ta` — sports feed and match filters
- `/en/reels`, `/ta/reels` — vertical video feed
- `/en/explore`, `/ta/explore` — explore page
- `/en/notifications`, `/ta/notifications` — notifications page
- `/en/profile`, `/ta/profile` — profile and sign-in state
- `/en/post`, `/ta/post` — organizer publishing route
- `/privacy`, `/delete-account` — privacy and account deletion information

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
