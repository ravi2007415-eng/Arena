"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Compass,
  Flame,
  MapPin,
  Plus,
  Radio,
  Search,
  Sparkles,
  Trophy,
  UserPlus,
  X,
} from "lucide-react";
import type { MatchLevel, SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { getSportTheme, SPORT_IDS } from "@/lib/sport-themes";
import { haversineKm } from "@/lib/utils";
import { useArena } from "../ArenaProvider";
import { SocialPostCard } from "./SocialPostCard";
import { EmptyState, SportGlyph } from "./SportGraphics";
import { TeamBadge } from "./StatusBadge";

type RankMode = "recommended" | "latest" | "nearby" | "following";
type FeedFilterTab =
  | "all"
  | "matches"
  | "live"
  | "tournaments"
  | "teams"
  | "players"
  | "tryouts"
  | "results"
  | "training"
  | "nearby";

export function SocialHomepageClient() {
  const {
    locale,
    t,
    posts,
    fixtures,
    tournaments,
    teams,
    players,
    districts,
    venues,
    currentUser,
    manualDistrict,
    setManualDistrict,
    selectedRadiusKm,
    setSelectedRadiusKm,
    userLocation,
    locationStatus,
    requestLocation,
    hiddenPostIds,
    followedTeamIds,
    followedOrganizerIds,
    followedSportIds,
    toggleFollowTeam,
    setComposerOpen,
    pendingNewPostsCount,
    simulateNewPostArrival,
    loadPendingNewPosts,
  } = useArena();

  const router = useRouter();
  const pathname = usePathname() || `/${locale}`;
  const searchParams = useSearchParams();

  const [rank, setRank] = useState<RankMode>(
    (searchParams.get("rank") as RankMode) || "recommended"
  );
  const [filterTab, setFilterTab] = useState<FeedFilterTab>(
    (searchParams.get("feed") as FeedFilterTab) || "all"
  );
  const [sportFilter, setSportFilter] = useState<SportId | "all">(
    (searchParams.get("sport") as SportId | "all") || "all"
  );
  const [levelFilter, setLevelFilter] = useState<MatchLevel | "all">(
    (searchParams.get("level") as MatchLevel | "all") || "all"
  );
  const [freeOnly, setFreeOnly] = useState(searchParams.get("free") === "true");
  const [regOpenOnly, setRegOpenOnly] = useState(searchParams.get("reg") === "true");
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get("verified") === "true");
  const [searchQ, setSearchQ] = useState(searchParams.get("q") || "");

  const pushQuery = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (!v || v === "all" || v === "false") next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const activeDistrict = manualDistrict;
  const activeDistrictObj = districts.find((d) => d.id === activeDistrict);

  const visiblePosts = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (!p.approved || p.isDraft) return false;
      if (hiddenPostIds.includes(p.id)) return false;

      if (sportFilter !== "all" && p.sport !== sportFilter) return false;
      if (levelFilter !== "all" && p.matchLevel !== levelFilter) return false;

      if (freeOnly) {
        const feeText = `${p.entryFee?.en ?? ""} ${p.entryFee?.ta ?? ""}`.toLowerCase();
        if (!feeText.includes("free") && !feeText.includes("இலவச")) return false;
      }
      if (regOpenOnly && p.registrationStatus !== "open") return false;
      if (verifiedOnly && !p.authorVerified) return false;

      if (filterTab === "matches" && p.type !== "match") return false;
      if (filterTab === "live") {
        const linked = fixtures.find((f) => f.id === p.fixtureId);
        if (p.type !== "live_update" && linked?.status !== "live") return false;
      }
      if (filterTab === "tournaments" && p.type !== "tournament") return false;
      if (filterTab === "teams" && p.type !== "team_update") return false;
      if (
        filterTab === "players" &&
        p.type !== "player_available" &&
        p.type !== "looking_for_players"
      ) {
        return false;
      }
      if (filterTab === "tryouts" && p.type !== "tryout" && p.type !== "looking_for_players") {
        return false;
      }
      if (filterTab === "results" && p.type !== "result") return false;
      if (filterTab === "training" && p.type !== "training") return false;
      if (filterTab === "nearby" && activeDistrict && p.districtId !== activeDistrict) {
        if (userLocation) {
          const dObj = districts.find((d) => d.id === p.districtId);
          if (dObj && haversineKm(userLocation.lat, userLocation.lng, dObj.lat, dObj.lng) > selectedRadiusKm) {
            return false;
          }
        } else {
          return false;
        }
      }

      if (rank === "nearby" && activeDistrict && p.districtId !== activeDistrict) {
        return false;
      }
      if (rank === "following") {
        const followed =
          followedOrganizerIds.includes(p.authorId) ||
          (p.teamId ? followedTeamIds.includes(p.teamId) : false) ||
          followedSportIds.includes(p.sport);
        if (!followed) return false;
      }

      if (q) {
        const hay = `${p.title.en} ${p.title.ta} ${p.content.en} ${p.content.ta} ${p.authorName.en} ${p.authorName.ta} ${p.sport} ${p.districtId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    // Ranking sort
    return [...list].sort((a, b) => {
      if (rank === "latest") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      const score = (post: typeof a) => {
        let s = 0;
        if (activeDistrict && post.districtId === activeDistrict) s += 10;
        if (followedSportIds.includes(post.sport)) s += 4;
        if (currentUser?.preferredSports.includes(post.sport)) s += 4;
        if (post.teamId && followedTeamIds.includes(post.teamId)) s += 6;
        if (followedOrganizerIds.includes(post.authorId)) s += 5;
        if (post.authorVerified) s += 2;
        s += Math.min(5, Math.floor((post.supportCount + post.interestedCount) / 40));
        return s;
      };
      return score(b) - score(a);
    });
  }, [
    posts,
    hiddenPostIds,
    sportFilter,
    levelFilter,
    freeOnly,
    regOpenOnly,
    verifiedOnly,
    filterTab,
    fixtures,
    activeDistrict,
    userLocation,
    districts,
    selectedRadiusKm,
    rank,
    followedOrganizerIds,
    followedTeamIds,
    followedSportIds,
    searchQ,
    currentUser,
  ]);

  const nearbyMatches = useMemo(() => {
    const approved = fixtures.filter((f) => f.approved && !f.isDraft);
    const local = activeDistrict
      ? approved.filter((f) => f.districtId === activeDistrict)
      : approved;
    return (local.length > 0 ? local : approved).slice(0, 4);
  }, [fixtures, activeDistrict]);

  const suggestedTeams = useMemo(() => {
    const local = activeDistrict
      ? teams.filter((tm) => tm.districtId === activeDistrict)
      : teams;
    return (local.length > 0 ? local : teams).slice(0, 4);
  }, [teams, activeDistrict]);

  const suggestedPlayers = useMemo(() => {
    const local = activeDistrict
      ? players.filter((pl) => pl.districtId === activeDistrict)
      : players;
    return (local.length > 0 ? local : players).slice(0, 4);
  }, [players, activeDistrict]);

  const trendingSports = useMemo(() => {
    const counts = new Map<SportId, number>();
    for (const p of posts) {
      if (!activeDistrict || p.districtId === activeDistrict) {
        counts.set(p.sport, (counts.get(p.sport) ?? 0) + 1);
      }
    }
    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    return sorted.length > 0
      ? sorted.slice(0, 4)
      : ([
          ["volleyball", 3],
          ["cricket", 3],
          ["kabaddi", 2],
          ["football", 2],
        ] as [SportId, number][]);
  }, [posts, activeDistrict]);

  const clearFeedFilters = () => {
    setRank("recommended");
    setFilterTab("all");
    setSportFilter("all");
    setLevelFilter("all");
    setFreeOnly(false);
    setRegOpenOnly(false);
    setVerifiedOnly(false);
    setSearchQ("");
    setManualDistrict(null);
    router.replace(pathname, { scroll: false });
  };

  const filterTabs: { id: FeedFilterTab; label: string }[] = [
    { id: "all", label: t("social.filterAll") },
    { id: "matches", label: t("social.filterMatches") },
    { id: "live", label: t("social.filterLive") },
    { id: "tournaments", label: t("social.filterTournaments") },
    { id: "teams", label: t("social.filterTeams") },
    { id: "players", label: t("social.filterPlayers") },
    { id: "tryouts", label: t("social.filterTryouts") },
    { id: "results", label: t("social.filterResults") },
    { id: "training", label: t("social.filterTraining") },
    { id: "nearby", label: t("social.filterNearby") },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Center Social Feed Column */}
      <div className="space-y-4 xl:col-span-8">
        {/* Location Bar & Live Indicator */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2FB373]">
                <MapPin className="h-3.5 w-3.5 text-[#C8102E]" />
                {activeDistrictObj
                  ? pickLocalized(activeDistrictObj.name, locale)
                  : t("social.allTamilNadu")}
                {locationStatus === "granted" && ` • ${selectedRadiusKm} km`}
              </p>
              <h1 className="mt-0.5 text-lg font-bold text-[var(--foreground)] sm:text-xl">
                {t("social.happeningNearYou")}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={requestLocation}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                  locationStatus === "granted"
                    ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                    : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                {t("social.useCurrentLocation")}
              </button>

              <select
                aria-label={t("social.manualDistrict")}
                value={activeDistrict ?? "all"}
                onChange={(e) =>
                  setManualDistrict(e.target.value === "all" ? null : e.target.value)
                }
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
              >
                <option value="all">{t("social.allTamilNadu")}</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {pickLocalized(d.name, locale)}
                  </option>
                ))}
              </select>

              <select
                aria-label={t("common.radius")}
                value={selectedRadiusKm}
                onChange={(e) => setSelectedRadiusKm(Number(e.target.value))}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
              >
                {[5, 10, 25, 50].map((km) => (
                  <option key={km} value={km}>
                    {km} km
                  </option>
                ))}
              </select>
            </div>
          </div>

          {locationStatus === "denied" && (
            <p className="mt-2 text-xs text-amber-400">
              {t("common.locationDenied")} — {t("common.locationDeniedHint")}
            </p>
          )}
        </section>

        {/* Create-Post Composer Prompt Box */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#1F5C42] text-xs font-bold text-[#F4F1EA]">
              {currentUser?.avatarInitials ?? "AR"}
            </span>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="flex h-11 flex-1 items-center rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 text-left text-xs text-[var(--muted)] hover:border-[#2FB373] sm:text-sm"
            >
              {t("social.whatsHappening")}
            </button>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#C8102E] px-4 text-xs font-bold text-[#F4F1EA]"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">{t("social.postSportsUpdate")}</span>
            </button>
          </div>
        </section>

        {/* Feed Ranking Switcher + Simulated New Post Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-xs">
            {(
              [
                ["recommended", t("social.rankRecommended")],
                ["latest", t("social.rankLatest")],
                ["nearby", t("social.rankNearby")],
                ["following", t("social.rankFollowing")],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setRank(key);
                  pushQuery({ rank: key });
                }}
                className={`h-9 rounded-lg px-3 font-semibold transition ${
                  rank === key
                    ? "bg-[#1F5C42] text-[#F4F1EA]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={simulateNewPostArrival}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#2FB373]" />
            {t("common.demoOnly")}: +1 Live Post
          </button>
        </div>

        {pendingNewPostsCount > 0 && (
          <button
            type="button"
            onClick={loadPendingNewPosts}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1F5C42] py-2.5 text-xs font-bold text-[#F4F1EA] transition hover:opacity-90"
          >
            <Radio className="h-4 w-4 animate-live-dot" />
            {t("social.newPostsAvailable", { count: pendingNewPostsCount })}
          </button>
        )}

        {/* Filter Bar */}
        <section className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {filterTabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFilterTab(item.id);
                  pushQuery({ feed: item.id });
                }}
                className={`inline-flex h-9 shrink-0 items-center rounded-xl border px-3 text-xs font-semibold ${
                  filterTab === item.id
                    ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                    : "border-[var(--border)] bg-[var(--background)] text-[var(--muted)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative min-w-[160px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="search"
                value={searchQ}
                onChange={(e) => {
                  setSearchQ(e.target.value);
                  pushQuery({ q: e.target.value.trim() || null });
                }}
                placeholder={t("common.searchPlaceholder")}
                className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] pl-8 pr-3 text-xs"
              />
            </div>

            <select
              aria-label={t("navigation.sports")}
              value={sportFilter}
              onChange={(e) => {
                const v = e.target.value as SportId | "all";
                setSportFilter(v);
                pushQuery({ sport: v });
              }}
              className="h-9 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            >
              <option value="all">{t("common.all")} {t("navigation.sports")}</option>
              {SPORT_IDS.map((s) => (
                <option key={s} value={s}>
                  {t(`sports.${s}`)}
                </option>
              ))}
            </select>

            <select
              aria-label="Match level"
              value={levelFilter}
              onChange={(e) => {
                const v = e.target.value as MatchLevel | "all";
                setLevelFilter(v);
                pushQuery({ level: v });
              }}
              className="h-9 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            >
              <option value="all">{t("common.all")} Levels</option>
              <option value="local">{t("social.levelLocal")}</option>
              <option value="district">{t("social.levelDistrict")}</option>
              <option value="state">{t("social.levelState")}</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setFreeOnly(!freeOnly);
                pushQuery({ free: !freeOnly ? "true" : null });
              }}
              className={`h-9 rounded-xl border px-2.5 font-semibold ${
                freeOnly
                  ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                  : "border-[var(--border)] text-[var(--muted)]"
              }`}
            >
              {t("social.freeEntry")}
            </button>

            <button
              type="button"
              onClick={() => {
                setVerifiedOnly(!verifiedOnly);
                pushQuery({ verified: !verifiedOnly ? "true" : null });
              }}
              className={`h-9 rounded-xl border px-2.5 font-semibold ${
                verifiedOnly
                  ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                  : "border-[var(--border)] text-[var(--muted)]"
              }`}
            >
              {t("social.verifiedOnly")}
            </button>

            {(sportFilter !== "all" ||
              levelFilter !== "all" ||
              freeOnly ||
              verifiedOnly ||
              searchQ ||
              filterTab !== "all") && (
              <button
                type="button"
                onClick={clearFeedFilters}
                className="inline-flex h-9 items-center gap-1 text-xs font-bold text-[#C8102E]"
              >
                <X className="h-3.5 w-3.5" />
                {t("common.clearAll")}
              </button>
            )}
          </div>
        </section>

        {/* Main Social Feed Stream */}
        {visiblePosts.length === 0 ? (
          <EmptyState
            variant="search"
            title={t("fixtures.noResultsFound")}
            description={
              activeDistrict
                ? t("social.noNearbyPosts", { km: selectedRadiusKm })
                : t("fixtures.noResultsHint")
            }
            actionLabel={t("common.clearFilters")}
            onAction={clearFeedFilters}
          />
        ) : (
          <div className="space-y-4">
            {visiblePosts.map((post) => (
              <SocialPostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </div>

      {/* Right Discovery Sidebar (Desktop column, Horizontal scroll cards on mobile) */}
      <aside className="space-y-4 xl:col-span-4">
        {/* Nearby Matches */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Radio className="h-4 w-4 text-[#C8102E]" />
              {t("social.nearbyMatches")}
            </h2>
            <Link href={`/${locale}/fixtures`} className="text-xs font-semibold text-[#2FB373] hover:underline">
              {t("common.all")}
            </Link>
          </div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 xl:flex-col xl:overflow-visible">
            {nearbyMatches.map((fix) => {
              const v = venues.find((item) => item.id === fix.venueId);
              return (
                <Link
                  key={fix.id}
                  href={`/${locale}/fixtures/${fix.id}`}
                  className="min-w-[230px] rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-xs hover:border-[#2FB373] xl:min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#2FB373]">{t(`sports.${fix.sport}`)}</span>
                    {fix.status === "live" && (
                      <span className="rounded bg-[#C8102E] px-1.5 py-0.5 text-[10px] font-bold text-[#F4F1EA]">
                        LIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate font-bold text-[var(--foreground)]">
                    {pickLocalized(fix.title, locale)}
                  </p>
                  <p className="mt-0.5 truncate text-[var(--muted)]">
                    {fix.date} • {v ? pickLocalized(v.name, locale) : ""}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Trending Sports */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Flame className="h-4 w-4 text-[#2FB373]" />
            {t("social.trendingSports")}
          </h2>
          <div className="flex flex-wrap gap-2">
            {trendingSports.map(([sp, count]) => (
              <Link
                key={sp}
                href={`/${locale}/sports/${sp}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs font-semibold hover:border-[#2FB373]"
              >
                <SportGlyph sport={sp} className="h-3.5 w-3.5 text-[#2FB373]" />
                <span>{t(`sports.${sp}`)}</span>
                <span className="text-[var(--muted)]">({count})</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Upcoming Tournaments */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Trophy className="h-4 w-4 text-[#2FB373]" />
              {t("social.upcomingTournaments")}
            </h2>
            <Link href={`/${locale}/tournaments`} className="text-xs font-semibold text-[#2FB373] hover:underline">
              {t("common.all")}
            </Link>
          </div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 xl:flex-col xl:overflow-visible">
            {tournaments.slice(0, 3).map((tr) => {
              const st = getSportTheme(tr.sport);
              return (
                <Link
                  key={tr.id}
                  href={`/${locale}/tournaments/${tr.id}`}
                  className="flex min-w-[230px] items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs hover:border-[#2FB373] xl:min-w-0"
                >
                  <div className="min-w-0">
                    <span
                      className="inline-block rounded px-1.5 py-0.5 text-[10px] font-bold text-[#17191B]"
                      style={{ backgroundColor: st.primaryColor }}
                    >
                      {t(`sports.${tr.sport}`)}
                    </span>
                    <p className="mt-1 truncate font-bold">{pickLocalized(tr.name, locale)}</p>
                    <p className="text-[11px] text-[var(--muted)]">{tr.startDate}</p>
                  </div>
                  <span className="shrink-0 rounded-lg border border-[var(--border)] px-2 py-1 font-semibold">
                    View
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Suggested Teams */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">{t("social.suggestedTeams")}</h2>
            <Link href={`/${locale}/teams`} className="text-xs font-semibold text-[#2FB373] hover:underline">
              {t("common.all")}
            </Link>
          </div>
          <div className="space-y-2.5">
            {suggestedTeams.map((tm) => {
              const isFollowed = followedTeamIds.includes(tm.id);
              return (
                <div
                  key={tm.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs"
                >
                  <Link href={`/${locale}/teams/${tm.id}`} className="flex min-w-0 items-center gap-2.5">
                    <TeamBadge team={tm} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-bold">{pickLocalized(tm.name, locale)}</p>
                      <p className="text-[11px] text-[var(--muted)]">{t(`sports.${tm.sport}`)}</p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleFollowTeam(tm.id)}
                    className={`h-8 shrink-0 rounded-lg border px-2.5 text-[11px] font-semibold ${
                      isFollowed
                        ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                        : "border-[var(--border)] text-[var(--foreground)]"
                    }`}
                  >
                    {isFollowed ? t("common.following") : t("common.follow")}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Suggested Players Looking for Teams */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold">
              <UserPlus className="h-4 w-4 text-[#2FB373]" />
              {t("social.suggestedPlayers")}
            </h2>
            <Link href={`/${locale}/players`} className="text-xs font-semibold text-[#2FB373] hover:underline">
              {t("common.all")}
            </Link>
          </div>
          <div className="space-y-2.5">
            {suggestedPlayers.map((pl) => (
              <Link
                key={pl.id}
                href={`/${locale}/players`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs hover:border-[#2FB373]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1F5C42] text-[11px] font-bold text-[#F4F1EA]">
                    {pl.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-bold">{pickLocalized(pl.name, locale)}</p>
                    <p className="truncate text-[11px] text-[var(--muted)]">
                      {t(`sports.${pl.sport}`)} • {pickLocalized(pl.position, locale)}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-[#2FB373]">
                  {pl.districtId}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </aside>

      {/* Mobile Floating Post Button */}
      <button
        type="button"
        onClick={() => setComposerOpen(true)}
        aria-label={t("social.postSportsUpdate")}
        className="fixed bottom-20 right-4 z-30 inline-flex h-12 items-center gap-1.5 rounded-full bg-[#C8102E] px-4 text-xs font-bold text-[#F4F1EA] shadow-lg lg:hidden"
      >
        <Plus className="h-4 w-4" />
        <span>{t("navigation.post")}</span>
      </button>
    </div>
  );
}
