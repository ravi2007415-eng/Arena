import { NextResponse } from "next/server";
import type { Fixture, FixtureStatus, SportId } from "@/lib/arena-types";
import {
  filterAndSortFixtures,
  type DateTab,
  type SortMode,
} from "@/lib/fixture-query";
import { canAccessAdmin, hasPermission } from "@/lib/rbac";
import { validateFixtureSubmission } from "@/lib/schemas";
import { DISTRICTS_SEED, getArenaStore } from "@/lib/server-arena-store";
import { SPORT_THEMES } from "@/lib/sport-themes";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const store = getArenaStore();

  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? "20") || 20));
  const includeUnapproved = searchParams.get("includeUnapproved") === "true";

  const results = filterAndSortFixtures(
    store.fixtures,
    {
      q: searchParams.get("q") ?? undefined,
      sport: (searchParams.get("sport") as SportId | "all") ?? "all",
      district: searchParams.get("district") ?? "all",
      tournamentId: searchParams.get("tournamentId") ?? "all",
      status: (searchParams.get("status") as FixtureStatus | "all") ?? "all",
      dateRange: (searchParams.get("dateRange") as DateTab) ?? "all",
      sort: (searchParams.get("sort") as SortMode) ?? "date_asc",
      nearMe: searchParams.get("nearMe") === "true",
      radiusKm: Number(searchParams.get("radiusKm") ?? "50") || 50,
      userLat: searchParams.get("lat") ? Number(searchParams.get("lat")) : null,
      userLng: searchParams.get("lng") ? Number(searchParams.get("lng")) : null,
      includeUnapproved,
    },
    {
      teams: store.teams,
      venues: store.venues,
      tournaments: store.tournaments,
      districts: DISTRICTS_SEED,
    }
  );

  const start = (page - 1) * limit;
  const items = results.slice(start, start + limit);

  return NextResponse.json({
    ok: true,
    data: items,
    meta: {
      total: results.length,
      page,
      limit,
      hasMore: start + limit < results.length,
    },
  });
}

export async function POST(request: Request) {
  const roleHeader = request.headers.get("x-arena-role") ?? "viewer";
  if (!hasPermission(roleHeader as "viewer" | "organizer" | "admin", "submit:fixture")) {
    return NextResponse.json(
      { ok: false, error: "Role does not allow submitting fixtures." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const locale = body.locale === "ta" ? "ta" : "en";
  const input = {
    sport: String(body.sport ?? "volleyball") as SportId,
    tournamentId: String(body.tournamentId ?? "tour-kongu-volley-2026"),
    homeTeamId: String(body.homeTeamId ?? ""),
    awayTeamId: String(body.awayTeamId ?? ""),
    titleEn: String(body.titleEn ?? ""),
    titleTa: typeof body.titleTa === "string" ? body.titleTa : undefined,
    date: String(body.date ?? ""),
    time: String(body.time ?? ""),
    venueId: String(body.venueId ?? ""),
    districtId: String(body.districtId ?? ""),
    format: String(body.format ?? ""),
    entryFee: String(body.entryFee ?? "Free"),
    contactPhone: String(body.contactPhone ?? ""),
    registrationLink:
      typeof body.registrationLink === "string" ? body.registrationLink : undefined,
    notes: typeof body.notes === "string" ? body.notes : undefined,
  };

  const check = validateFixtureSubmission(input, locale);
  if (!check.valid) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", errors: check.errors },
      { status: 400 }
    );
  }

  const store = getArenaStore();
  const isAdminActor = canAccessAdmin(roleHeader as "admin");
  const newId = `fix-${Date.now()}`;
  const theme = SPORT_THEMES[input.sport] ?? SPORT_THEMES.other;

  const created: Fixture = {
    id: newId,
    title: {
      en: input.titleEn.trim(),
      ta: input.titleTa?.trim() || input.titleEn.trim(),
    },
    description: {
      en: input.notes?.trim() || `${theme.name} ${input.format} fixture`,
      ta: input.notes?.trim() || `${theme.name} ${input.format} போட்டி`,
    },
    sport: input.sport,
    format: input.format.trim(),
    tournamentId: input.tournamentId,
    homeTeamId: input.homeTeamId,
    awayTeamId: input.awayTeamId,
    venueId: input.venueId,
    districtId: input.districtId,
    date: input.date,
    time: input.time,
    status: isAdminActor ? "upcoming" : "pending",
    registrationStatus: "open",
    entryFee: { en: input.entryFee.trim(), ta: input.entryFee.trim() },
    ticketInfo: { en: "Open venue entry", ta: "பொது நுழைவு" },
    weather: { en: "28°C • Clear", ta: "28°C • தெளிவு" },
    expectedAttendance: 1000,
    refereeName: { en: "Assigned Official", ta: "நியமிக்கப்பட்ட நடுவர்" },
    refereeId: "user-referee",
    organizerId: "user-organizer",
    contactPhone: input.contactPhone.trim(),
    posterUrl: `/posters/${input.sport === "other" ? "other" : input.sport}.svg`,
    registrationLink: input.registrationLink?.trim() || undefined,
    savedCount: 0,
    approved: isAdminActor,
    liveScore: {
      homeScore: 0,
      awayScore: 0,
      periodLabel: {
        en: isAdminActor ? "Upcoming" : "Pending review",
        ta: isAdminActor ? "வரவிருக்கும்" : "ஒப்புதல் நிலுவையில்",
      },
      detailLine: {
        en: isAdminActor ? "Published to schedule" : "Submitted for Admin approval",
        ta: isAdminActor ? "அட்டவணையில் வெளியிடப்பட்டது" : "நிர்வாகி ஒப்புதலுக்கு சமர்ப்பிக்கப்பட்டது",
      },
      lastUpdated: new Date().toISOString(),
    },
    events: [],
  };

  store.fixtures.unshift(created);
  return NextResponse.json({ ok: true, data: created }, { status: 201 });
}
