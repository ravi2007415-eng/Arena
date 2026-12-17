# Arena — Tamil Nadu Sports Fixtures, Live Scores & Tournaments

Arena is a mobile-first, bilingual (**English & தமிழ்**) sports social network and tournament discovery platform built with Next.js App Router, TypeScript, and Tailwind CSS (ready for **MongoDB**).

## Features
- **Localized App (`/en/...` & `/ta/...`):** Full English & Tamil UI, sports vocabulary, team/venue/fixture localization, and `Intl.DateTimeFormat` date/time formatting.
- **Zero-Config Demo Mode:** Explore all screens immediately without external services using seeded Tamil Nadu teams, venues, tournaments, live scores, notifications, and 4 quick-switch roles.
- **11 Sport Visual Themes:** Volleyball, Cricket, Football, Kabaddi, Athletics, Basketball, Hockey, Tennis, Badminton, Running, and Other — each with custom SVG court/pitch/track graphics and motion presets (respecting `prefers-reduced-motion`).
- **Discovery & Maps:** Search by English or Tamil names, filter by sport, all 38 Tamil Nadu districts, date range, status, and "Near me" distance radius (5/10/25/50 km), with Card, List, Calendar, and Interactive Map views.
- **Live Match Center:** Real-time demo/referee scoring for Volleyball sets, Cricket overs/runs/wickets, Football goals/cards, Kabaddi raids/tackles, Basketball quarters, and Athletics lanes.
- **Calendar & Reminders:** Month, Week, Day, and Agenda views with Google Calendar, Apple Calendar, and `.ics` download.
- **Role-Based Workspaces:** Viewer, Organizer (`/organizer`), Referee (`/referee`), Team Manager, and Admin (`/admin` with analytics charts, approval queue, report moderation, user management, and audit logs).

## Demo Accounts
Switch instantly in the Demo Mode bar or on `/en/profile` (for local development/demo only):
- **Viewer:** `viewer@arena.demo` (password: `demo-viewer-2026`)
- **Player:** `player@arena.demo` (password: `demo-player-2026`)
- **Organizer:** `organizer@arena.demo` (password: `demo-organizer-2026`)
- **Referee:** `referee@arena.demo` (password: `demo-referee-2026`)
- **Admin:** `admin@arena.demo` (password: `demo-admin-2026`)

## Routes Overview
- `/en`, `/ta`, `/en/home`, `/ta/home` — Location-Based Sports Social Feed Homepage
- `/en/explore` — Explore Matches, Live, Tournaments, Teams, Players, Tryouts & Results
- `/en/nearby` — Radius-Based Nearby Matches & Interactive Map
- `/en/players` — Players Looking for Teams & Open Tryouts
- `/en/dashboard` — Personalized Metrics Dashboard
- `/en/fixtures`, `/en/fixtures/[fixtureId]` — Match Discovery, Filters, Map & Match Details
- `/en/live`, `/en/live/[fixtureId]`, `/en/fixtures/[fixtureId]/live` — Live Match Center
- `/en/calendar` — Month/Week/Day/List Calendar & `.ics` Export
- `/en/sports`, `/en/sports/[sportId]` — Sport Hubs & Visual Heroes
- `/en/teams`, `/en/teams/[teamId]` — Teams, Rosters & Win/Loss Records
- `/en/tournaments`, `/en/tournaments/[tournamentId]` — Standings, Brackets, Rules
- `/en/venues`, `/en/venues/[venueId]` — Stadiums, Maps, Facilities & Directions
- `/en/saved`, `/en/notifications`, `/en/profile` — Saved Items, Alerts & Settings
- `/en/organizer`, `/en/referee`, `/en/admin` — Role-Protected Workspaces

## Setup & Local Development
1. Install Node.js LTS (`>= 20`) and run inside `arena/`:
   ```bash
   npm install
   ```
2. Optional live MongoDB database setup (Demo Mode works immediately without this):
   Add `.env.local`:
   ```env
   MONGODB_URI=your_mongodb_atlas_connection_string
   MONGODB_DB=arena
   ```
   *(Prisma schema definitions are also included in `prisma/schema.prisma`.)*
3. Start development mode:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Testing & Verification
```bash
npm run lint
npm test
npm run security-check
npm run build
```

## Production Deployment (Vercel Free Tier)
See `DEPLOYMENT_GUIDE.md` for step-by-step free Vercel + MongoDB Atlas deployment and Google Play TWA instructions.

## Known Limitations
- Demo Mode edits persist in browser `localStorage` and server memory until reset via **Reset demo data**.
- Playwright E2E spec (`e2e/arena.spec.ts`) requires installing `@playwright/test` and Chromium locally before running `npx playwright test`.
