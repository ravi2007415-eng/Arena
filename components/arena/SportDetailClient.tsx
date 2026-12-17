"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { SportScoreboard } from "./LiveMatchClient";
import { EmptyState, SportHero } from "./SportGraphics";
import { TeamBadge } from "./StatusBadge";

type SportTab =
  | "overview"
  | "fixtures"
  | "live"
  | "results"
  | "teams"
  | "tournaments"
  | "standings";

export function SportDetailClient({ sportId }: { sportId: string }) {
  const { locale, t, fixtures, teams, tournaments } = useArena();
  const normalized = sportId.toLowerCase() as SportId;
  const [activeTab, setActiveTab] = useState<SportTab>("overview");

  if (!SPORT_IDS.includes(normalized)) {
    return (
      <EmptyState
        variant="empty"
        title={t("fixtures.noFixturesFound")}
        description={t("sports.subtitle")}
        actionLabel={t("navigation.sports")}
        actionHref={`/${locale}/sports`}
      />
    );
  }

  const sportFixtures = fixtures.filter((f) => f.sport === normalized && f.approved);
  const liveFixtures = sportFixtures.filter((f) => f.status === "live" || f.status === "break");
  const upcomingFixtures = sportFixtures.filter(
    (f) => f.status === "upcoming" || f.status === "starting_soon"
  );
  const completedFixtures = sportFixtures.filter((f) => f.status === "completed");
  const sportTeams = teams.filter((tm) => tm.sport === normalized);
  const sportTournaments = tournaments.filter((tr) => tr.sport === normalized);

  const tabs: { id: SportTab; label: string }[] = [
    { id: "overview", label: t("fixtures.overview") },
    { id: "fixtures", label: t("navigation.fixtures") },
    { id: "live", label: t("navigation.live") },
    { id: "results", label: t("fixtures.results") },
    { id: "teams", label: t("navigation.teams") },
    { id: "tournaments", label: t("navigation.tournaments") },
    { id: "standings", label: t("sports.standings") },
  ];

  return (
    <div className="space-y-5">
      <SportHero
        sport={normalized}
        liveCount={liveFixtures.length}
        upcomingCount={upcomingFixtures.length}
      />

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex h-10 shrink-0 items-center rounded-xl border px-3.5 text-xs font-semibold ${
              activeTab === tab.id
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {(activeTab === "overview" || activeTab === "fixtures") && (
        <section className="space-y-3">
          {sportFixtures.length === 0 ? (
            <EmptyState
              variant="empty"
              title={t("fixtures.noFixturesFound")}
              description={t("fixtures.noResultsHint")}
              actionLabel={t("navigation.fixtures")}
              actionHref={`/${locale}/fixtures`}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {sportFixtures.map((fix) => (
                <FixtureCard key={fix.id} fixture={fix} />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "live" && (
        <section className="space-y-4">
          {liveFixtures.length === 0 ? (
            <EmptyState
              variant="live"
              title={t("fixtures.noLiveMatches")}
              description={t("fixtures.noLiveHint")}
              actionLabel={t("navigation.live")}
              actionHref={`/${locale}/live`}
            />
          ) : (
            liveFixtures.map((fix) => <SportScoreboard key={fix.id} fixture={fix} />)
          )}
        </section>
      )}

      {activeTab === "results" && (
        <section className="space-y-3">
          {completedFixtures.length === 0 ? (
            <EmptyState
              variant="empty"
              title={t("fixtures.noFixturesFound")}
              description={t("fixtures.noResultsHint")}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {completedFixtures.map((fix) => (
                <FixtureCard key={fix.id} fixture={fix} />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "teams" && (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sportTeams.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">{t("teams.noTeams")}</p>
          ) : (
            sportTeams.map((tm) => (
              <Link
                key={tm.id}
                href={`/${locale}/teams/${tm.id}`}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[#2FB373]"
              >
                <TeamBadge team={tm} />
                <div>
                  <p className="text-sm font-bold">{pickLocalized(tm.name, locale)}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {tm.wins}W - {tm.losses}L
                  </p>
                </div>
              </Link>
            ))
          )}
        </section>
      )}

      {activeTab === "tournaments" && (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {sportTournaments.map((tr) => (
            <Link
              key={tr.id}
              href={`/${locale}/tournaments/${tr.id}`}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[#2FB373]"
            >
              <p className="text-base font-bold">{pickLocalized(tr.name, locale)}</p>
              <p className="mt-1 text-xs text-[#2FB373]">{pickLocalized(tr.prizePool, locale)}</p>
            </Link>
          ))}
        </section>
      )}

      {activeTab === "standings" && (
        <section className="space-y-3">
          {sportTournaments.map((tr) => (
            <div
              key={tr.id}
              className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="border-b border-[var(--border)] px-4 py-2.5 text-sm font-bold">
                {pickLocalized(tr.name, locale)}
              </div>
              <div className="divide-y divide-[var(--border)] text-xs">
                {tr.standings.map((row) => {
                  const tm = teams.find((item) => item.id === row.teamId);
                  return (
                    <div key={row.teamId} className="flex items-center justify-between px-4 py-2.5">
                      <span className="font-semibold">
                        {tm ? pickLocalized(tm.name, locale) : row.teamId}
                      </span>
                      <span>
                        {row.won}W-{row.lost}L • <strong>{row.points} pts</strong> ({row.netMetric})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
