"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Compass,
  LayoutGrid,
  List,
  Map as MapIcon,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { FixtureStatus, SportId } from "@/lib/arena-types";
import {
  filterAndSortFixtures,
  type DateTab,
  type SortMode,
} from "@/lib/fixture-query";
import { formatLocaleDate, pickLocalized } from "@/lib/i18n";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { InteractiveMap } from "./InteractiveMap";
import { EmptyState, LoadingSkeleton, SportGlyph } from "./SportGraphics";

type FixtureTab =
  | "all"
  | "today"
  | "tomorrow"
  | "week"
  | "month"
  | "saved"
  | "nearby"
  | "by_sport"
  | "by_district";

type ViewMode = "card" | "list" | "calendar" | "map";

export function FixturesClient() {
  const {
    locale,
    t,
    fixtures,
    teams,
    venues,
    tournaments,
    districts,
    savedFixtureIds,
    userLocation,
    locationStatus,
    requestLocation,
    resetCounter,
  } = useArena();

  const router = useRouter();
  const pathname = usePathname() || `/${locale}/fixtures`;
  const searchParams = useSearchParams();

  const [tab, setTab] = useState<FixtureTab>(
    (searchParams.get("tab") as FixtureTab) || "all"
  );
  const [sport, setSport] = useState<SportId | "all">(
    (searchParams.get("sport") as SportId | "all") || "all"
  );
  const [district, setDistrict] = useState<string>(
    searchParams.get("district") || "all"
  );
  const [tournamentId, setTournamentId] = useState<string>(
    searchParams.get("tournament") || "all"
  );
  const [statusFilter, setStatusFilter] = useState<FixtureStatus | "all">(
    (searchParams.get("status") as FixtureStatus | "all") || "all"
  );
  const [sortMode, setSortMode] = useState<SortMode>(
    (searchParams.get("sort") as SortMode) || "date_asc"
  );
  const [viewMode, setViewMode] = useState<ViewMode>(
    (searchParams.get("view") as ViewMode) || "card"
  );
  const [radiusKm, setRadiusKm] = useState<number>(
    Number(searchParams.get("radius") || "50") || 50
  );
  const [searchInput, setSearchInput] = useState<string>(
    searchParams.get("q") || ""
  );
  const [debouncedQuery, setDebouncedQuery] = useState<string>(
    searchParams.get("q") || ""
  );
  const [visibleLimit, setVisibleLimit] = useState(6);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [simulateError, setSimulateError] = useState(false);

  // Sync URL query params asynchronously when searchParams change externally
  useEffect(() => {
    const tId = setTimeout(() => {
      const qParam = searchParams.get("q") || "";
      setSearchInput(qParam);
      setDebouncedQuery(qParam);
      setSport((searchParams.get("sport") as SportId | "all") || "all");
      setDistrict(searchParams.get("district") || "all");
      setTab((searchParams.get("tab") as FixtureTab) || "all");
      setViewMode((searchParams.get("view") as ViewMode) || "card");
    }, 0);
    return () => clearTimeout(tId);
  }, [searchParams]);

  // Reset local filters when Demo Reset triggers
  useEffect(() => {
    if (resetCounter === 0) return;
    const tId = setTimeout(() => {
      setTab("all");
      setSport("all");
      setDistrict("all");
      setTournamentId("all");
      setStatusFilter("all");
      setSortMode("date_asc");
      setViewMode("card");
      setRadiusKm(50);
      setSearchInput("");
      setDebouncedQuery("");
      router.replace(pathname, { scroll: false });
    }, 0);
    return () => clearTimeout(tId);
  }, [resetCounter, pathname, router]);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput);
      setIsFiltering(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Update URL query string cleanly whenever filter state changes
  const pushUrlParams = (overrides: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(overrides)) {
      if (!v || v === "all" || (k === "view" && v === "card") || (k === "sort" && v === "date_asc")) {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const clearAllFilters = () => {
    setTab("all");
    setSport("all");
    setDistrict("all");
    setTournamentId("all");
    setStatusFilter("all");
    setSortMode("date_asc");
    setRadiusKm(50);
    setSearchInput("");
    setDebouncedQuery("");
    router.replace(pathname, { scroll: false });
  };

  const dateRangeFromTab: DateTab =
    tab === "today" || tab === "tomorrow" || tab === "week" || tab === "month"
      ? tab
      : "all";

  const filtered = useMemo(() => {
    return filterAndSortFixtures(
      fixtures,
      {
        q: debouncedQuery,
        sport,
        district,
        tournamentId,
        status: statusFilter,
        dateRange: dateRangeFromTab,
        savedOnly: tab === "saved",
        savedIds: savedFixtureIds,
        nearMe: tab === "nearby",
        radiusKm,
        userLat: userLocation?.lat,
        userLng: userLocation?.lng,
        sort: tab === "nearby" ? "distance" : sortMode,
      },
      { teams, venues, tournaments, districts }
    );
  }, [
    fixtures,
    debouncedQuery,
    sport,
    district,
    tournamentId,
    statusFilter,
    dateRangeFromTab,
    tab,
    savedFixtureIds,
    radiusKm,
    userLocation,
    sortMode,
    teams,
    venues,
    tournaments,
    districts,
  ]);

  const activeFilters: { label: string; onClear: () => void }[] = [];
  if (sport !== "all") {
    activeFilters.push({
      label: t(`sports.${sport}`),
      onClear: () => {
        setSport("all");
        pushUrlParams({ sport: null });
      },
    });
  }
  if (district !== "all") {
    const dObj = districts.find((d) => d.id === district);
    activeFilters.push({
      label: dObj ? pickLocalized(dObj.name, locale) : district,
      onClear: () => {
        setDistrict("all");
        pushUrlParams({ district: null });
      },
    });
  }
  if (tournamentId !== "all") {
    const trObj = tournaments.find((tr) => tr.id === tournamentId);
    activeFilters.push({
      label: trObj ? pickLocalized(trObj.name, locale) : tournamentId,
      onClear: () => {
        setTournamentId("all");
        pushUrlParams({ tournament: null });
      },
    });
  }
  if (statusFilter !== "all") {
    activeFilters.push({
      label: statusFilter,
      onClear: () => {
        setStatusFilter("all");
        pushUrlParams({ status: null });
      },
    });
  }
  if (debouncedQuery.trim()) {
    activeFilters.push({
      label: `"${debouncedQuery.trim()}"`,
      onClear: () => {
        setSearchInput("");
        setDebouncedQuery("");
        pushUrlParams({ q: null });
      },
    });
  }

  const tabsList: { id: FixtureTab; label: string }[] = [
    { id: "all", label: t("fixtures.tabAll") },
    { id: "today", label: t("fixtures.tabToday") },
    { id: "tomorrow", label: t("fixtures.tabTomorrow") },
    { id: "week", label: t("fixtures.tabWeek") },
    { id: "month", label: t("fixtures.tabMonth") },
    { id: "saved", label: t("fixtures.tabSaved") },
    { id: "nearby", label: t("fixtures.tabNearby") },
    { id: "by_sport", label: t("fixtures.tabBySport") },
    { id: "by_district", label: t("fixtures.tabByDistrict") },
  ];

  const paginated = filtered.slice(0, visibleLimit);

  return (
    <div className="space-y-4">
      {/* Page Heading + View Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">
            {t("fixtures.upcomingTitle")}
          </h1>
          <p className="text-xs text-[var(--muted)]">
            {t("fixtures.fixtureCount", { count: filtered.length })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-xs"
            role="tablist"
            aria-label="Fixture view mode"
          >
            {(
              [
                ["card", LayoutGrid, t("fixtures.viewCard")],
                ["list", List, t("fixtures.viewList")],
                ["calendar", Calendar, t("fixtures.viewCalendar")],
                ["map", MapIcon, t("fixtures.viewMap")],
              ] as const
            ).map(([mode, Icon, label]) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={viewMode === mode}
                onClick={() => {
                  setViewMode(mode);
                  pushUrlParams({ view: mode });
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 font-semibold transition ${
                  viewMode === mode
                    ? "bg-[#1F5C42] text-[#F4F1EA]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Scrollable Main Tabs */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {tabsList.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => {
              setTab(item.id);
              pushUrlParams({ tab: item.id });
              if (item.id === "nearby" && !userLocation) {
                requestLocation();
              }
            }}
            className={`inline-flex h-10 shrink-0 items-center rounded-xl border px-3.5 text-xs font-semibold transition ${
              tab === item.id
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Search + Desktop Filter Bar + Mobile Filter Sheet Trigger */}
      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                pushUrlParams({ q: e.target.value.trim() || null });
              }}
              placeholder={t("common.searchPlaceholder")}
              aria-label={t("common.search")}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] pl-9 pr-8 text-sm text-[var(--foreground)] outline-none focus:border-[#2FB373]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedQuery("");
                  pushUrlParams({ q: null });
                }}
                aria-label={t("common.clearFilters")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileSheetOpen((prev) => !prev)}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-xs font-semibold text-[var(--foreground)] md:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {t("common.filters")} ({activeFilters.length})
          </button>

          <button
            type="button"
            onClick={requestLocation}
            aria-pressed={locationStatus === "granted"}
            className={`inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
              locationStatus === "granted"
                ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
            }`}
          >
            <Compass className="h-4 w-4" />
            {t("common.nearMe")}
          </button>
        </div>

        {/* Sport Horizontal Pills */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            aria-pressed={sport === "all"}
            onClick={() => {
              setSport("all");
              pushUrlParams({ sport: null });
            }}
            className={`inline-flex h-9 shrink-0 items-center rounded-full border px-3 text-xs font-semibold transition ${
              sport === "all"
                ? "border-[#2FB373] bg-[#2FB373]/20 text-[var(--foreground)]"
                : "border-[var(--border)] bg-[var(--background)] text-[var(--muted)]"
            }`}
          >
            {t("common.all")}
          </button>
          {SPORT_IDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sport === s}
              onClick={() => {
                setSport(s);
                pushUrlParams({ sport: s });
              }}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                sport === s
                  ? "border-[#2FB373] bg-[#2FB373]/20 text-[var(--foreground)]"
                  : "border-[var(--border)] bg-[var(--background)] text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              <SportGlyph sport={s} className="h-3.5 w-3.5" />
              {t(`sports.${s}`)}
            </button>
          ))}
        </div>

        {/* Desktop Selects / Mobile Sheet Filter Controls */}
        <div
          className={`grid-cols-1 gap-2 sm:grid-cols-2 md:grid md:grid-cols-5 ${
            mobileSheetOpen ? "grid" : "hidden"
          }`}
        >
          <select
            aria-label={t("common.selectDistrict")}
            value={district}
            onChange={(e) => {
              setDistrict(e.target.value);
              pushUrlParams({ district: e.target.value });
            }}
            className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs text-[var(--foreground)]"
          >
            <option value="all">{t("common.allDistricts")}</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {pickLocalized(d.name, locale)}
              </option>
            ))}
          </select>

          <select
            aria-label={t("navigation.tournaments")}
            value={tournamentId}
            onChange={(e) => {
              setTournamentId(e.target.value);
              pushUrlParams({ tournament: e.target.value });
            }}
            className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs text-[var(--foreground)]"
          >
            <option value="all">{t("navigation.tournaments")} ({t("common.all")})</option>
            {tournaments.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {pickLocalized(tr.name, locale)}
              </option>
            ))}
          </select>

          <select
            aria-label="Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as FixtureStatus | "all");
              pushUrlParams({ status: e.target.value });
            }}
            className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs text-[var(--foreground)]"
          >
            <option value="all">{t("common.all")} Status</option>
            <option value="live">{t("fixtures.statusLive")}</option>
            <option value="upcoming">{t("fixtures.statusUpcoming")}</option>
            <option value="starting_soon">{t("fixtures.statusStartingSoon")}</option>
            <option value="completed">{t("fixtures.statusCompleted")}</option>
            <option value="postponed">{t("fixtures.statusPostponed")}</option>
          </select>

          <select
            aria-label={t("common.radius")}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs text-[var(--foreground)]"
          >
            {[5, 10, 25, 50].map((km) => (
              <option key={km} value={km}>
                {t("common.radius")}: {km} km
              </option>
            ))}
          </select>

          <select
            aria-label="Sort fixtures"
            value={sortMode}
            onChange={(e) => {
              setSortMode(e.target.value as SortMode);
              pushUrlParams({ sort: e.target.value });
            }}
            className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs text-[var(--foreground)]"
          >
            <option value="date_asc">{t("fixtures.sortDateAsc")}</option>
            <option value="date_desc">{t("fixtures.sortDateDesc")}</option>
            <option value="distance">{t("fixtures.sortDistance")}</option>
            <option value="popular">{t("fixtures.sortPopular")}</option>
          </select>
        </div>

        {/* Removable Active Filter Chips */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-2.5">
            {activeFilters.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.onClear}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[#2FB373]/40 bg-[#2FB373]/12 px-2.5 text-xs font-medium text-[var(--foreground)]"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="ml-1 text-xs font-semibold text-[#C8102E] hover:underline"
            >
              {t("common.clearAll")}
            </button>
          </div>
        )}
      </div>

      {/* Location Denied Helpful Fallback Notice */}
      {locationStatus === "denied" && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-[var(--foreground)]">
          <strong>{t("common.locationDenied")}:</strong> {t("common.locationDeniedHint")}
        </div>
      )}

      {/* Results Area */}
      {simulateError ? (
        <EmptyState
          variant="error"
          title={t("common.somethingWrong")}
          description={t("common.tryAgain")}
          actionLabel={t("common.retry")}
          onAction={() => setSimulateError(false)}
        />
      ) : isFiltering ? (
        <LoadingSkeleton count={3} />
      ) : filtered.length === 0 ? (
        <EmptyState
          variant={tab === "saved" ? "saved" : "search"}
          title={
            tab === "saved" ? t("fixtures.noSavedFixtures") : t("fixtures.noResultsFound")
          }
          description={
            tab === "saved" ? t("fixtures.noSavedHint") : t("fixtures.noResultsHint")
          }
          actionLabel={t("common.clearFilters")}
          onAction={clearAllFilters}
        />
      ) : viewMode === "map" ? (
        <InteractiveMap fixtures={filtered} radiusKm={radiusKm} />
      ) : viewMode === "calendar" ? (
        <div className="space-y-2.5">
          {filtered.map((fix) => (
            <div
              key={fix.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
            >
              <div>
                <p className="text-xs font-semibold text-[#2FB373]">
                  {formatLocaleDate(fix.date, locale)} • {fix.time}
                </p>
                <Link
                  href={`/${locale}/fixtures/${fix.id}`}
                  className="text-sm font-bold text-[var(--foreground)] hover:underline"
                >
                  {pickLocalized(fix.title, locale)}
                </Link>
              </div>
              <Link
                href={`/${locale}/calendar`}
                className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] px-3 text-xs font-semibold"
              >
                {t("navigation.calendar")}
              </Link>
            </div>
          ))}
        </div>
      ) : viewMode === "list" ? (
        <div className="space-y-3">
          {paginated.map((fix) => (
            <FixtureCard key={fix.id} fixture={fix} variant="list" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {paginated.map((fix) => (
            <FixtureCard key={fix.id} fixture={fix} />
          ))}
        </div>
      )}

      {/* Load More Pagination */}
      {filtered.length > visibleLimit && viewMode !== "map" && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + 6)}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--foreground)] hover:border-[#2FB373]"
          >
            {t("common.loadMore")} ({filtered.length - visibleLimit})
          </button>
        </div>
      )}
    </div>
  );
}
