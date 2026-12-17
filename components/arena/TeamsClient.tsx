"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Phone, Sparkles, Users } from "lucide-react";
import type { SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { EmptyState } from "./SportGraphics";
import { TeamBadge, TeamForm } from "./StatusBadge";

type TeamTab = "popular" | "followed" | "by_sport" | "by_district" | "active";
type TeamDetailTab = "overview" | "fixtures" | "results" | "players" | "stats" | "tournaments";

export function TeamsIndexClient() {
  const {
    locale,
    t,
    teams,
    districts,
    followedTeamIds,
    toggleFollowTeam,
  } = useArena();

  const [tab, setTab] = useState<TeamTab>("popular");
  const [sportFilter, setSportFilter] = useState<SportId | "all">("all");
  const [districtFilter, setDistrictFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    let list = [...teams];
    if (tab === "followed") {
      list = list.filter((tm) => followedTeamIds.includes(tm.id));
    } else if (tab === "popular") {
      list.sort((a, b) => b.wins - a.wins);
    }
    if (sportFilter !== "all") {
      list = list.filter((tm) => tm.sport === sportFilter);
    }
    if (districtFilter !== "all") {
      list = list.filter((tm) => tm.districtId === districtFilter);
    }
    return list;
  }, [teams, tab, followedTeamIds, sportFilter, districtFilter]);

  const tabs: { id: TeamTab; label: string }[] = [
    { id: "popular", label: t("teams.popular") },
    { id: "followed", label: t("teams.followed") },
    { id: "by_sport", label: t("teams.bySport") },
    { id: "by_district", label: t("teams.byDistrict") },
    { id: "active", label: t("teams.recentlyActive") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-[#2FB373]" />
        <h1 className="text-2xl font-bold">{t("teams.teamsTitle")}</h1>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex h-10 shrink-0 items-center rounded-xl border px-3.5 text-xs font-semibold ${
              tab === item.id
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          aria-label={t("navigation.sports")}
          value={sportFilter}
          onChange={(e) => setSportFilter(e.target.value as SportId | "all")}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
        >
          <option value="all">{t("common.all")} {t("navigation.sports")}</option>
          {SPORT_IDS.map((s) => (
            <option key={s} value={s}>
              {t(`sports.${s}`)}
            </option>
          ))}
        </select>

        <select
          aria-label={t("common.selectDistrict")}
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
        >
          <option value="all">{t("common.allDistricts")}</option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {pickLocalized(d.name, locale)}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          variant="empty"
          title={t("teams.noTeams")}
          description={t("fixtures.noResultsHint")}
          actionLabel={t("common.clearFilters")}
          onAction={() => {
            setTab("popular");
            setSportFilter("all");
            setDistrictFilter("all");
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tm) => {
            const d = districts.find((item) => item.id === tm.districtId);
            const followed = followedTeamIds.includes(tm.id);
            return (
              <div
                key={tm.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[#2FB373]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <TeamBadge team={tm} />
                      <div>
                        <Link
                          href={`/${locale}/teams/${tm.id}`}
                          className="text-base font-bold hover:underline"
                        >
                          {pickLocalized(tm.name, locale)}
                        </Link>
                        <p className="text-xs text-[var(--muted)]">
                          {t(`sports.${tm.sport}`)} • {d ? pickLocalized(d.name, locale) : tm.districtId}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFollowTeam(tm.id)}
                      className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold ${
                        followed
                          ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                          : "border-[var(--border)] text-[var(--muted)]"
                      }`}
                    >
                      {followed ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {followed ? t("common.following") : t("common.follow")}
                    </button>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs text-[var(--muted)]">
                    {pickLocalized(tm.description, locale)}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                  <span className="font-bold">
                    {tm.wins}W - {tm.losses}L {tm.draws ? `- ${tm.draws}D` : ""}
                  </span>
                  <TeamForm form={tm.recentForm} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TeamDetailClient({ teamId }: { teamId: string }) {
  const {
    locale,
    t,
    teams,
    fixtures,
    tournaments,
    districts,
    followedTeamIds,
    toggleFollowTeam,
  } = useArena();

  const team = teams.find((tm) => tm.id === teamId);
  const [activeTab, setActiveTab] = useState<TeamDetailTab>("overview");

  if (!team) {
    return (
      <EmptyState
        variant="empty"
        title={t("teams.noTeams")}
        description={t("fixtures.noResultsHint")}
        actionLabel={t("navigation.teams")}
        actionHref={`/${locale}/teams`}
      />
    );
  }

  const district = districts.find((d) => d.id === team.districtId);
  const followed = followedTeamIds.includes(team.id);
  const teamFixtures = fixtures.filter(
    (f) => f.approved && (f.homeTeamId === team.id || f.awayTeamId === team.id)
  );
  const completed = teamFixtures.filter((f) => f.status === "completed");
  const upcoming = teamFixtures.filter((f) => f.status !== "completed");
  const teamTournaments = tournaments.filter((tr) => tr.teamIds.includes(team.id));

  const tabs: { id: TeamDetailTab; label: string }[] = [
    { id: "overview", label: t("fixtures.overview") },
    { id: "fixtures", label: t("navigation.fixtures") },
    { id: "results", label: t("fixtures.results") },
    { id: "players", label: t("teams.players") },
    { id: "stats", label: t("fixtures.statistics") },
    { id: "tournaments", label: t("navigation.tournaments") },
  ];

  return (
    <div className="space-y-5">
      <Link
        href={`/${locale}/teams`}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("common.back")}
      </Link>

      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <TeamBadge team={team} size="lg" />
          <div>
            <h1 className="text-2xl font-bold">{pickLocalized(team.name, locale)}</h1>
            <p className="text-xs text-[var(--muted)]">
              {t(`sports.${team.sport}`)} • {district ? pickLocalized(district.name, locale) : team.districtId}
              {team.socialHandle ? ` • ${team.socialHandle}` : ""}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs">
              <span className="font-bold text-[#2FB373]">
                {team.wins}W - {team.losses}L {team.draws ? `- ${team.draws}D` : ""}
              </span>
              <TeamForm form={team.recentForm} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => toggleFollowTeam(team.id)}
            className={`inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold ${
              followed
                ? "border border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "bg-[#1F5C42] text-[#F4F1EA]"
            }`}
          >
            {followed ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            {followed ? t("common.following") : t("common.follow")}
          </button>

          <a
            href={`tel:${team.contactPhone.replace(/[^\d+]/g, "")}`}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3.5 text-xs font-semibold"
          >
            <Phone className="h-4 w-4" />
            {t("common.call")}
          </a>
        </div>
      </section>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`inline-flex h-10 shrink-0 items-center rounded-xl border px-3.5 text-xs font-semibold ${
              activeTab === item.id
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
          <p>{pickLocalized(team.description, locale)}</p>
          <p className="text-xs text-[var(--muted)]">
            <strong>{t("teams.coach")}:</strong> {pickLocalized(team.coach, locale)} •{" "}
            <strong>{team.contactPhone}</strong>
          </p>
        </div>
      )}

      {activeTab === "fixtures" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {upcoming.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">{t("fixtures.noFixturesFound")}</p>
          ) : (
            upcoming.map((f) => <FixtureCard key={f.id} fixture={f} />)
          )}
        </div>
      )}

      {activeTab === "results" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {completed.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">{t("fixtures.noFixturesFound")}</p>
          ) : (
            completed.map((f) => <FixtureCard key={f.id} fixture={f} />)
          )}
        </div>
      )}

      {activeTab === "players" && (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-sm">
          {team.players.length === 0 ? (
            <p className="p-4 text-xs text-[var(--muted)]">Squad list published on matchday.</p>
          ) : (
            team.players.map((pl) => (
              <div key={pl.id} className="flex items-center justify-between p-3.5">
                <div>
                  <p className="font-bold">
                    #{pl.jerseyNumber} {pickLocalized(pl.name, locale)}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {pickLocalized(pl.position, locale)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#2FB373]">
                  {pickLocalized(pl.statsSummary, locale)}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "stats" && (
        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-center">
          <div>
            <p className="text-xs text-[var(--muted)]">Wins</p>
            <p className="text-2xl font-extrabold text-[#2FB373]">{team.wins}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">Losses</p>
            <p className="text-2xl font-extrabold text-[#C8102E]">{team.losses}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">Win Rate</p>
            <p className="text-2xl font-extrabold">
              {Math.round((team.wins / Math.max(1, team.wins + team.losses + team.draws)) * 100)}%
            </p>
          </div>
        </div>
      )}

      {activeTab === "tournaments" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {teamTournaments.map((tr) => (
            <Link
              key={tr.id}
              href={`/${locale}/tournaments/${tr.id}`}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[#2FB373]"
            >
              <p className="font-bold">{pickLocalized(tr.name, locale)}</p>
              <p className="text-xs text-[#2FB373]">{pickLocalized(tr.prizePool, locale)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
