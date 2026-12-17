"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bookmark,
  Calendar,
  Compass,
  MapPin,
  Radio,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { isoOffsetDate } from "@/lib/arena-seed";
import { filterAndSortFixtures, type DateTab } from "@/lib/fixture-query";
import { formatLocaleDate, pickLocalized } from "@/lib/i18n";
import { getSportTheme } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { FixtureActivityBarChart, SportDistributionChart } from "./ActivityCharts";
import { FixtureCard } from "./FixtureCard";
import { EmptyState, SportGlyph } from "./SportGraphics";
import { TeamBadge } from "./StatusBadge";

export function DashboardClient() {
  const {
    locale,
    t,
    currentUser,
    fixtures,
    teams,
    tournaments,
    venues,
    districts,
    savedFixtureIds,
    followedTeamIds,
    followedSportIds,
    recentlyViewedIds,
    userLocation,
    locationStatus,
    requestLocation,
  } = useArena();

  const [quickRange, setQuickRange] = useState<DateTab>("all");
  const todayIso = isoOffsetDate(0);

  const approvedFixtures = useMemo(
    () => fixtures.filter((f) => f.approved && !f.isDraft),
    [fixtures]
  );

  const liveFixtures = useMemo(
    () => approvedFixtures.filter((f) => f.status === "live" || f.status === "break"),
    [approvedFixtures]
  );

  const fixturesTodayCount = useMemo(
    () => approvedFixtures.filter((f) => f.date === todayIso).length,
    [approvedFixtures, todayIso]
  );

  const quickUpcoming = useMemo(() => {
    const filtered = filterAndSortFixtures(
      approvedFixtures,
      {
        dateRange: quickRange,
        sort: "date_asc",
        userLat: userLocation?.lat,
        userLng: userLocation?.lng,
      },
      { teams, venues, tournaments, districts }
    );
    // Prioritize user's preferred sports / followed teams / preferred districts
    const prefSports = currentUser?.preferredSports ?? followedSportIds;
    const prefDistricts = currentUser?.preferredDistricts ?? [];
    return [...filtered].sort((a, b) => {
      const aScore =
        (prefSports.includes(a.sport) ? 2 : 0) +
        (prefDistricts.includes(a.districtId) ? 2 : 0) +
        (followedTeamIds.includes(a.homeTeamId) || followedTeamIds.includes(a.awayTeamId) ? 3 : 0);
      const bScore =
        (prefSports.includes(b.sport) ? 2 : 0) +
        (prefDistricts.includes(b.districtId) ? 2 : 0) +
        (followedTeamIds.includes(b.homeTeamId) || followedTeamIds.includes(b.awayTeamId) ? 3 : 0);
      return bScore - aScore;
    });
  }, [
    approvedFixtures,
    quickRange,
    userLocation,
    teams,
    venues,
    tournaments,
    districts,
    currentUser,
    followedSportIds,
    followedTeamIds,
  ]);

  const nearbyFixtures = useMemo(() => {
    if (userLocation) {
      return filterAndSortFixtures(
        approvedFixtures,
        {
          sort: "distance",
          userLat: userLocation.lat,
          userLng: userLocation.lng,
        },
        { teams, venues, tournaments, districts }
      ).slice(0, 3);
    }
    const preferredDistricts = currentUser?.preferredDistricts ?? ["erode", "chennai", "coimbatore"];
    return approvedFixtures
      .filter((f) => preferredDistricts.includes(f.districtId))
      .slice(0, 3);
  }, [approvedFixtures, userLocation, teams, venues, tournaments, districts, currentUser]);

  const followedTeams = useMemo(
    () => teams.filter((tm) => followedTeamIds.includes(tm.id)),
    [teams, followedTeamIds]
  );

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => approvedFixtures.find((f) => f.id === id))
        .filter((f): f is NonNullable<typeof f> => Boolean(f)),
    [recentlyViewedIds, approvedFixtures]
  );

  const savedFixtures = useMemo(
    () => approvedFixtures.filter((f) => savedFixtureIds.includes(f.id)),
    [approvedFixtures, savedFixtureIds]
  );

  const userName = currentUser
    ? pickLocalized(currentUser.name, locale).split(" ")[0]
    : t("common.appName");

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2FB373]">
            {formatLocaleDate(todayIso, locale)}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--foreground)] sm:text-3xl">
            {t("fixtures.greeting", { name: userName })}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("common.tagline")} • {followedSportIds.map((s) => t(`sports.${s}`)).join(", ")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={requestLocation}
            className={`inline-flex h-11 min-w-[44px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
              locationStatus === "granted"
                ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:border-[#2FB373]"
            }`}
          >
            <Compass className="h-4 w-4" />
            {locationStatus === "requesting" ? t("common.loading") : t("common.nearMe")}
          </button>

          <Link
            href={`/${locale}/fixtures`}
            className="inline-flex h-11 min-w-[44px] items-center gap-2 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA] hover:opacity-90"
          >
            <Calendar className="h-4 w-4" />
            {t("navigation.fixtures")}
          </Link>
        </div>
      </section>

      {/* 4 Summary Stat Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          href={`/${locale}/fixtures?tab=today`}
          icon={<Calendar className="h-5 w-5 text-[#2FB373]" />}
          label={t("fixtures.fixturesToday")}
          value={fixturesTodayCount}
        />
        <SummaryCard
          href={`/${locale}/live`}
          icon={<Radio className="h-5 w-5 text-[#C8102E]" />}
          label={t("fixtures.liveMatches")}
          value={liveFixtures.length}
          highlight
        />
        <SummaryCard
          href={`/${locale}/venues`}
          icon={<MapPin className="h-5 w-5 text-[#2FB373]" />}
          label={t("fixtures.nearbyVenues")}
          value={venues.length}
        />
        <SummaryCard
          href={`/${locale}/teams?tab=followed`}
          icon={<Users className="h-5 w-5 text-[#2FB373]" />}
          label={t("fixtures.followedTeamsCount")}
          value={followedTeams.length}
        />
      </section>

      {/* Live Now Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C8102E] animate-live-dot" />
            <h2 className="text-lg font-bold text-[var(--foreground)]">
              {t("fixtures.liveNow")}
            </h2>
          </div>
          <Link
            href={`/${locale}/live`}
            className="text-xs font-semibold text-[#2FB373] hover:underline"
          >
            {t("common.viewDetails")} →
          </Link>
        </div>

        {liveFixtures.length === 0 ? (
          <EmptyState
            variant="live"
            title={t("fixtures.noLiveMatches")}
            description={t("fixtures.noLiveHint")}
            actionLabel={t("navigation.fixtures")}
            actionHref={`/${locale}/fixtures`}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {liveFixtures.map((fix) => (
              <FixtureCard key={fix.id} fixture={fix} />
            ))}
          </div>
        )}
      </section>

      {/* Quick Filters + Upcoming Fixtures */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--foreground)]">
            {t("fixtures.upcomingTitle")}
          </h2>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", t("common.all")],
                ["today", t("common.today")],
                ["tomorrow", t("common.tomorrow")],
                ["week", t("common.thisWeek")],
                ["month", t("common.thisMonth")],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setQuickRange(key)}
                className={`h-9 min-w-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                  quickRange === key
                    ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {quickUpcoming.length === 0 ? (
          <EmptyState
            variant="empty"
            title={t("fixtures.noFixturesFound")}
            description={t("fixtures.noResultsHint")}
            actionLabel={t("common.clearFilters")}
            onAction={() => setQuickRange("all")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {quickUpcoming.slice(0, 6).map((fix) => (
              <FixtureCard key={fix.id} fixture={fix} />
            ))}
          </div>
        )}
      </section>

      {/* Matches Near You + Recommended Tournaments */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--foreground)]">
              <MapPin className="h-4 w-4 text-[#C8102E]" />
              {t("fixtures.nearbyMatches")}
            </h2>
            <Link
              href={`/${locale}/fixtures?view=map`}
              className="text-xs font-semibold text-[#2FB373] hover:underline"
            >
              {t("fixtures.viewMap")} →
            </Link>
          </div>
          <div className="space-y-2.5">
            {nearbyFixtures.map((fix) => (
              <FixtureCard key={fix.id} fixture={fix} variant="list" />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--foreground)]">
              <Trophy className="h-4 w-4 text-[#2FB373]" />
              {t("fixtures.recommendedTournaments")}
            </h2>
            <Link
              href={`/${locale}/tournaments`}
              className="text-xs font-semibold text-[#2FB373] hover:underline"
            >
              {t("navigation.tournaments")} →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tournaments.slice(0, 4).map((tr) => {
              const st = getSportTheme(tr.sport);
              return (
                <Link
                  key={tr.id}
                  href={`/${locale}/tournaments/${tr.id}`}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition hover:border-[#2FB373]"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-lg text-[#17191B]"
                      style={{ backgroundColor: st.primaryColor }}
                    >
                      <SportGlyph sport={tr.sport} className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-semibold text-[var(--muted)]">
                      {t(`sports.${tr.sport}`)}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-bold text-[var(--foreground)]">
                    {pickLocalized(tr.name, locale)}
                  </p>
                  <p className="mt-1 text-xs text-[#2FB373]">
                    {pickLocalized(tr.prizePool, locale)}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* Followed Teams & Saved / Recently Viewed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
              <Sparkles className="h-4 w-4 text-[#2FB373]" />
              {t("fixtures.followedTeamsSection")}
            </h2>
            <Link href={`/${locale}/teams`} className="text-xs text-[#2FB373] hover:underline">
              {t("common.all")}
            </Link>
          </div>
          <div className="space-y-2">
            {followedTeams.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">{t("teams.noTeams")}</p>
            ) : (
              followedTeams.map((tm) => (
                <Link
                  key={tm.id}
                  href={`/${locale}/teams/${tm.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5 hover:border-[#2FB373]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TeamBadge team={tm} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--foreground)]">
                        {pickLocalized(tm.name, locale)}
                      </p>
                      <p className="text-[11px] text-[var(--muted)]">
                        {tm.wins}W - {tm.losses}L
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#2FB373]">{t(`sports.${tm.sport}`)}</span>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
              <Bookmark className="h-4 w-4 text-[#2FB373]" />
              {t("fixtures.savedMatches")}
            </h2>
            <Link href={`/${locale}/saved`} className="text-xs text-[#2FB373] hover:underline">
              {t("common.all")}
            </Link>
          </div>
          <div className="space-y-2">
            {savedFixtures.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">{t("fixtures.noSavedFixtures")}</p>
            ) : (
              savedFixtures.slice(0, 4).map((f) => (
                <Link
                  key={f.id}
                  href={`/${locale}/fixtures/${f.id}`}
                  className="block rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs hover:border-[#2FB373]"
                >
                  <p className="truncate font-bold text-[var(--foreground)]">
                    {pickLocalized(f.title, locale)}
                  </p>
                  <p className="text-[var(--muted)]">
                    {formatLocaleDate(f.date, locale)} • {f.time}
                  </p>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
            <Activity className="h-4 w-4 text-[#2FB373]" />
            {t("fixtures.recentlyViewed")}
          </h2>
          <div className="space-y-2">
            {recentlyViewed.map((f) => (
              <Link
                key={f.id}
                href={`/${locale}/fixtures/${f.id}`}
                className="block rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs hover:border-[#2FB373]"
              >
                <p className="truncate font-bold text-[var(--foreground)]">
                  {pickLocalized(f.title, locale)}
                </p>
                <p className="text-[var(--muted)]">
                  {t(`sports.${f.sport}`)} • {f.format}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Dashboard Activity Charts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <FixtureActivityBarChart fixtures={approvedFixtures} />
        <SportDistributionChart fixtures={approvedFixtures} />
      </section>
    </div>
  );
}

function SummaryCard({
  href,
  icon,
  label,
  value,
  highlight = false,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`rounded-2xl border p-4 transition hover:-translate-y-0.5 ${
        highlight
          ? "border-[#C8102E]/45 bg-[#C8102E]/10"
          : "border-[var(--border)] bg-[var(--surface)] hover:border-[#2FB373]"
      }`}
    >
      <div className="flex items-center justify-between">
        {icon}
        <span className="text-2xl font-extrabold text-[var(--foreground)]">{value}</span>
      </div>
      <p className="mt-2 text-xs font-medium text-[var(--muted)]">{label}</p>
    </Link>
  );
}
