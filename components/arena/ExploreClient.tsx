"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Compass, Plus, Search, Trophy, UserCheck, Users } from "lucide-react";
import type { SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { SocialPostCard } from "./SocialPostCard";
import { EmptyState } from "./SportGraphics";
import { StatusBadge, TeamBadge } from "./StatusBadge";

type ExploreTab =
  | "all"
  | "matches"
  | "live"
  | "tournaments"
  | "teams"
  | "players"
  | "tryouts"
  | "results";

export function ExploreClient() {
  const {
    locale,
    t,
    posts,
    fixtures,
    tournaments,
    teams,
    players,
    venues,
    districts,
    hiddenPostIds,
    followedTeamIds,
    toggleFollowTeam,
    setComposerOpen,
  } = useArena();

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tab, setTab] = useState<ExploreTab>(
    (searchParams.get("tab") as ExploreTab) || "all"
  );
  const [sport, setSport] = useState<SportId | "all">(
    (searchParams.get("sport") as SportId | "all") || "all"
  );
  const [district, setDistrict] = useState<string>(
    searchParams.get("district") || ""
  );
  const [query, setQuery] = useState<string>(searchParams.get("q") || "");

  const updateUrl = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (!v || v === "all") params.delete(k);
      else params.set(k, v);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const tabOptions: { id: ExploreTab; label: string }[] = [
    { id: "all", label: t("social.filterAll") },
    { id: "matches", label: t("social.filterMatches") },
    { id: "live", label: t("social.filterLive") },
    { id: "tournaments", label: t("navigation.tournaments") },
    { id: "teams", label: t("navigation.teams") },
    { id: "players", label: t("navigation.players") },
    { id: "tryouts", label: t("social.filterTryouts") },
    { id: "results", label: t("social.filterResults") },
  ];

  const qLower = query.trim().toLowerCase();

  const visiblePosts = useMemo(() => {
    return posts.filter((p) => {
      if (!p.approved || hiddenPostIds.includes(p.id)) return false;
      if (sport !== "all" && p.sport !== sport) return false;
      if (district && p.districtId !== district) return false;
      if (qLower) {
        const venue = venues.find((v) => v.id === p.venueId);
        const hay = [
          pickLocalized(p.title, locale),
          pickLocalized(p.content, locale),
          pickLocalized(p.authorName, locale),
          venue ? pickLocalized(venue.name, locale) : "",
          p.districtId,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      if (tab === "tryouts") return p.type === "tryout" || p.type === "looking_for_players";
      if (tab === "results") return p.type === "result";
      if (tab === "matches") return p.type === "match";
      if (tab === "live") return p.type === "live_update";
      return true;
    });
  }, [posts, hiddenPostIds, sport, district, qLower, locale, tab, venues]);

  const filteredFixtures = useMemo(() => {
    return fixtures.filter((f) => {
      if (!f.approved) return false;
      if (sport !== "all" && f.sport !== sport) return false;
      if (district && f.districtId !== district) return false;
      if (tab === "live") return f.status === "live" || f.status === "break";
      if (tab === "results") return f.status === "completed";
      if (qLower) {
        const venue = venues.find((v) => v.id === f.venueId);
        const hay = [
          pickLocalized(f.title, locale),
          venue ? pickLocalized(venue.name, locale) : "",
          f.districtId,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [fixtures, sport, district, tab, qLower, locale, venues]);

  const filteredTournaments = useMemo(() => {
    return tournaments.filter((tr) => {
      if (sport !== "all" && tr.sport !== sport) return false;
      if (district && tr.districtId !== district) return false;
      if (qLower && !pickLocalized(tr.name, locale).toLowerCase().includes(qLower)) {
        return false;
      }
      return true;
    });
  }, [tournaments, sport, district, qLower, locale]);

  const filteredTeams = useMemo(() => {
    return teams.filter((tm) => {
      if (sport !== "all" && tm.sport !== sport) return false;
      if (district && tm.districtId !== district) return false;
      if (qLower && !pickLocalized(tm.name, locale).toLowerCase().includes(qLower)) {
        return false;
      }
      return true;
    });
  }, [teams, sport, district, qLower, locale]);

  const filteredPlayers = useMemo(() => {
    return players.filter((pl) => {
      if (sport !== "all" && pl.sport !== sport) return false;
      if (district && pl.districtId !== district) return false;
      if (
        qLower &&
        !`${pickLocalized(pl.name, locale)} ${pickLocalized(pl.position, locale)}`
          .toLowerCase()
          .includes(qLower)
      ) {
        return false;
      }
      return true;
    });
  }, [players, sport, district, qLower, locale]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
            <Compass className="h-6 w-6 text-[#2FB373]" />
            {t("social.exploreTitle")}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("social.whatsHappening")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C8102E] px-4 text-xs font-bold text-[#F4F1EA]"
        >
          <Plus className="h-4 w-4" />
          {t("social.postSportsUpdate")}
        </button>
      </div>

      {/* Tabs + Filters */}
      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist">
          {tabOptions.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => {
                setTab(item.id);
                updateUrl({ tab: item.id });
              }}
              className={`min-h-[40px] shrink-0 rounded-xl px-3 text-xs font-bold transition ${
                tab === item.id
                  ? "bg-[#1F5C42] text-[#F4F1EA]"
                  : "border border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                updateUrl({ q: e.target.value.trim() || null });
              }}
              placeholder={t("common.searchPlaceholder")}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-xs"
            />
          </div>

          <select
            aria-label={t("navigation.sports")}
            value={sport}
            onChange={(e) => {
              const v = e.target.value as SportId | "all";
              setSport(v);
              updateUrl({ sport: v });
            }}
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
          >
            <option value="all">{t("common.all")} {t("navigation.sports")}</option>
            {SPORT_IDS.map((s) => (
              <option key={s} value={s}>
                {t(`sports.${s}`)}
              </option>
            ))}
          </select>

          <select
            aria-label={t("social.locationLabel")}
            value={district}
            onChange={(e) => {
              setDistrict(e.target.value);
              updateUrl({ district: e.target.value || null });
            }}
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
          >
            <option value="">{t("social.allTamilNadu")}</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {pickLocalized(d.name, locale)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab Content */}
      {(tab === "all" || tab === "tryouts" || tab === "results" || tab === "live" || tab === "matches") && (
        <div className="space-y-4">
          {visiblePosts.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-2">
              {visiblePosts.map((post) => (
                <SocialPostCard key={post.id} post={post} />
              ))}
            </div>
          )}

          {(tab === "matches" || tab === "live" || tab === "results") && filteredFixtures.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredFixtures.map((f) => (
                <FixtureCard key={f.id} fixture={f} />
              ))}
            </div>
          )}

          {visiblePosts.length === 0 && filteredFixtures.length === 0 && (
            <EmptyState
              variant="search"
              title={t("fixtures.noResultsFound")}
              description={t("fixtures.noResultsHint")}
              actionLabel={t("common.clearAll")}
              onAction={() => {
                setQuery("");
                setSport("all");
                setDistrict("");
                updateUrl({ q: null, sport: null, district: null });
              }}
            />
          )}
        </div>
      )}

      {tab === "tournaments" && (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredTournaments.map((tr) => (
            <Link
              key={tr.id}
              href={`/${locale}/tournaments/${tr.id}`}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[#2FB373]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2FB373]">
                  <Trophy className="h-4 w-4" />
                  {t(`sports.${tr.sport}`)}
                </span>
                <StatusBadge
                  status={
                    tr.status === "ongoing"
                      ? "live"
                      : tr.status === "featured"
                      ? "upcoming"
                      : tr.status
                  }
                />
              </div>
              <h2 className="mt-2 text-base font-bold">{pickLocalized(tr.name, locale)}</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {tr.startDate} → {tr.endDate} • {tr.districtId}
              </p>
            </Link>
          ))}
        </div>
      )}

      {tab === "teams" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTeams.map((tm) => {
            const followed = followedTeamIds.includes(tm.id);
            return (
              <div
                key={tm.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-center gap-3">
                  <TeamBadge team={tm} />
                  <div className="min-w-0">
                    <Link
                      href={`/${locale}/teams/${tm.id}`}
                      className="block truncate text-sm font-bold hover:text-[#2FB373]"
                    >
                      {pickLocalized(tm.name, locale)}
                    </Link>
                    <p className="text-xs text-[var(--muted)]">
                      {t(`sports.${tm.sport}`)} • {tm.districtId}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-[var(--muted)]">
                    W{tm.wins}-L{tm.losses}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFollowTeam(tm.id)}
                    className={`min-h-[36px] rounded-xl px-3 font-bold ${
                      followed
                        ? "bg-[#1F5C42] text-[#F4F1EA]"
                        : "border border-[var(--border)] text-[var(--foreground)]"
                    }`}
                  >
                    {followed ? t("common.following") : t("common.follow")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "players" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPlayers.map((pl) => (
            <Link
              key={pl.id}
              href={`/${locale}/players`}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[#2FB373]"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1F5C42] text-xs font-bold text-[#F4F1EA]">
                  {pl.initials}
                </span>
                <div>
                  <p className="font-bold">{pickLocalized(pl.name, locale)}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {t(`sports.${pl.sport}`)} • {pickLocalized(pl.position, locale)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-[#2FB373]">
                  <UserCheck className="h-3.5 w-3.5" />
                  {pl.lookingForTeam ? t("social.lookingForTeam") : pickLocalized(pl.availability, locale)}
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                  <Users className="h-3.5 w-3.5" />
                  {pl.districtId}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
