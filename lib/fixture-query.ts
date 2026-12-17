import type {
  ArenaTournament,
  DistrictRecord,
  Fixture,
  FixtureStatus,
  SportId,
  Team,
  Venue,
} from "./arena-types";
import { isoOffsetDate } from "./arena-seed";
import { haversineKm } from "./utils";

export type DateTab = "all" | "today" | "tomorrow" | "week" | "month";
export type SortMode = "date_asc" | "date_desc" | "distance" | "popular";

export interface FixtureFilterParams {
  q?: string;
  sport?: SportId | "all";
  district?: string;
  tournamentId?: string;
  status?: FixtureStatus | "all";
  dateRange?: DateTab;
  savedOnly?: boolean;
  savedIds?: string[];
  nearMe?: boolean;
  radiusKm?: number;
  userLat?: number | null;
  userLng?: number | null;
  sort?: SortMode;
  includeUnapproved?: boolean;
}

export interface FixtureSearchContext {
  teams: Team[];
  venues: Venue[];
  tournaments: ArenaTournament[];
  districts: DistrictRecord[];
}

export function getFixtureDistanceKm(
  fixture: Fixture,
  venues: Venue[],
  userLat?: number | null,
  userLng?: number | null
): number | null {
  if (userLat === null || userLat === undefined || userLng === null || userLng === undefined) {
    return null;
  }
  const venue = venues.find((v) => v.id === fixture.venueId);
  if (!venue) return null;
  return Math.round(haversineKm(userLat, userLng, venue.lat, venue.lng));
}

export function filterAndSortFixtures(
  fixtures: Fixture[],
  params: FixtureFilterParams,
  ctx: FixtureSearchContext
): Fixture[] {
  const today = isoOffsetDate(0);
  const tomorrow = isoOffsetDate(1);
  const weekEnd = isoOffsetDate(7);
  const monthEnd = isoOffsetDate(30);
  const query = (params.q ?? "").trim().toLowerCase();

  const teamMap = new Map(ctx.teams.map((t) => [t.id, t]));
  const venueMap = new Map(ctx.venues.map((v) => [v.id, v]));
  const tourMap = new Map(ctx.tournaments.map((t) => [t.id, t]));
  const distMap = new Map(ctx.districts.map((d) => [d.id, d]));

  const filtered = fixtures.filter((fix) => {
    if (!params.includeUnapproved && !fix.approved) return false;
    if (fix.isDraft && !params.includeUnapproved) return false;

    if (params.sport && params.sport !== "all" && fix.sport !== params.sport) {
      return false;
    }

    if (params.district && params.district !== "all" && fix.districtId !== params.district) {
      return false;
    }

    if (
      params.tournamentId &&
      params.tournamentId !== "all" &&
      fix.tournamentId !== params.tournamentId
    ) {
      return false;
    }

    if (params.status && params.status !== "all" && fix.status !== params.status) {
      return false;
    }

    if (params.savedOnly) {
      if (!params.savedIds?.includes(fix.id)) return false;
    }

    if (params.dateRange && params.dateRange !== "all") {
      if (params.dateRange === "today" && fix.date !== today) return false;
      if (params.dateRange === "tomorrow" && fix.date !== tomorrow) return false;
      if (params.dateRange === "week" && (fix.date < today || fix.date > weekEnd)) {
        return false;
      }
      if (params.dateRange === "month" && (fix.date < today || fix.date > monthEnd)) {
        return false;
      }
    }

    if (params.nearMe && params.radiusKm && params.userLat != null && params.userLng != null) {
      const dist = getFixtureDistanceKm(fix, ctx.venues, params.userLat, params.userLng);
      if (dist !== null && dist > params.radiusKm) return false;
    }

    if (query) {
      const home = teamMap.get(fix.homeTeamId);
      const away = teamMap.get(fix.awayTeamId);
      const venue = venueMap.get(fix.venueId);
      const tour = tourMap.get(fix.tournamentId);
      const dist = distMap.get(fix.districtId);

      const playerText = [
        ...(home?.players ?? []),
        ...(away?.players ?? []),
      ]
        .map((p) => `${p.name.en} ${p.name.ta}`)
        .join(" ");

      const haystack = [
        fix.title.en,
        fix.title.ta,
        fix.description.en,
        fix.description.ta,
        fix.sport,
        fix.format,
        home?.name.en,
        home?.name.ta,
        away?.name.en,
        away?.name.ta,
        venue?.name.en,
        venue?.name.ta,
        venue?.address.en,
        venue?.address.ta,
        tour?.name.en,
        tour?.name.ta,
        dist?.name.en,
        dist?.name.ta,
        ...(dist?.aliases ?? []),
        playerText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sort = params.sort ?? "date_asc";
  return [...filtered].sort((a, b) => {
    if (sort === "date_desc") {
      return `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`);
    }
    if (sort === "popular") {
      return b.savedCount - a.savedCount;
    }
    if (sort === "distance") {
      const da =
        getFixtureDistanceKm(a, ctx.venues, params.userLat, params.userLng) ?? 9999;
      const db =
        getFixtureDistanceKm(b, ctx.venues, params.userLat, params.userLng) ?? 9999;
      return da - db;
    }
    // Live first, then chronological
    if (a.status === "live" && b.status !== "live") return -1;
    if (b.status === "live" && a.status !== "live") return 1;
    return `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`);
  });
}
