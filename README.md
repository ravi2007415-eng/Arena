# Arena

Arena is a bilingual, mobile-first place to find and share sports match notices across Tamil Nadu. The Phase 1 app shell uses a centered feed, a five-item desktop sidebar, and a floating mobile navigation bar. The feed reads approved match notices from MongoDB and shows a clean empty state when there are none.

## Stack

- Next.js 16, React 19, TypeScript
- Tailwind CSS 4
- MongoDB
- Lucide icons

## Local development

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). English is available at `/en` and Tamil at `/ta`.

## Checks

```powershell
npm run lint
npm run build
npm test
```

The automated API checks are read-only apart from an unauthenticated publish request, which verifies that a client supplied role cannot publish a notice.

## Main routes

- `/en` and `/ta` — match notice feed
- `/en/explore` and `/ta/explore` — explore placeholder
- `/en/notifications` and `/ta/notifications` — empty notification state
- `/en/profile` and `/ta/profile` — sign in or view the current account
- `/en/post` and `/ta/post` — organizer-gated publishing route

The publishing API writes organizer submissions to MongoDB as pending approval. The publishing screen is outside the current Phase 1 shell work.

## Data and authentication

The project no longer includes sample posts, demo users, automatic demo sign-in, or browser-persisted feed records. Approved notices are read from the MongoDB `posts` collection. Existing MongoDB records are not cleared by the app cleanup.

Set `MONGODB_URI`, optional `MONGODB_DB`, and `ARENA_SESSION_SECRET` in the local or deployment environment. Keep values out of source control and do not paste them into issue reports.
