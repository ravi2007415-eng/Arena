/**
 * Arena Development Seed Script (for Prisma / PostgreSQL)
 * Mirrors lib/arena-seed.ts so demo & PostgreSQL environments stay consistent.
 */

import {
  DEMO_USERS,
  DISTRICTS_SEED,
  FIXTURES_SEED,
  TEAMS_SEED,
  TOURNAMENTS_SEED,
  VENUES_SEED,
} from "../lib/arena-seed";
import { SPORT_IDS, SPORT_THEMES } from "../lib/sport-themes";

export function buildSeedSummary() {
  return {
    roles: ["viewer", "organizer", "referee", "team_manager", "admin", "super_admin"],
    sports: SPORT_IDS.map((id) => ({
      id,
      name: SPORT_THEMES[id].name,
      formats: SPORT_THEMES[id].formats,
    })),
    districts: DISTRICTS_SEED.length,
    users: DEMO_USERS.length,
    venues: VENUES_SEED.length,
    teams: TEAMS_SEED.length,
    tournaments: TOURNAMENTS_SEED.length,
    fixtures: FIXTURES_SEED.length,
  };
}

if (typeof process !== "undefined" && process.argv[1]?.endsWith("seed.ts")) {
  console.log("Arena Seed Summary:", JSON.stringify(buildSeedSummary(), null, 2));
}
