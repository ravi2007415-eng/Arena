# Arena

Arena is a bilingual, mobile-first web app for sports match notices across Tamil Nadu. The current focus is validating the web workflow before Android or Play Store packaging.

## Stack

- Next.js 16, React 19, TypeScript
- Tailwind CSS 4
- MongoDB Atlas
- Lucide icons

## Local development

```powershell
npm install
npm run dev
```

Configure `MONGODB_URI`, `MONGODB_DB`, and `ARENA_SESSION_SECRET` in `.env.local`. `MONGODB_DB` is required. `ARENA_SESSION_SECRET` must contain at least 32 bytes. Do not commit `.env.local` or paste its values into logs or issue reports.

The app uses `/en` for English and `/ta` for Tamil. The current Atlas database is named `arena`.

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

- Signup, login, logout, organizer sessions, saved notices, reports, and contact submissions use MongoDB.
- The public feed reads approved match notices only.
- Organizer submissions can be stored as pending, but the current app does not yet provide a complete organizer publishing and admin review workflow.
- Explore and notifications are currently empty states.
- Likes, comments, and follows are not yet persisted between sessions or devices.
- Account deletion currently records a request; it does not yet delete the account and associated data.

These gaps should be resolved and tested in the web beta before Android packaging.

## Main routes

- `/en`, `/ta` — match notice feed
- `/en/explore`, `/ta/explore` — explore page
- `/en/notifications`, `/ta/notifications` — notifications page
- `/en/profile`, `/ta/profile` — profile and sign-in state
- `/en/post`, `/ta/post` — organizer publishing route
- `/privacy`, `/delete-account` — privacy and account deletion information
