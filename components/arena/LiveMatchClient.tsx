"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Pause, Play, Radio, RefreshCw, Shield, Timer } from "lucide-react";
import type { Fixture, SportId } from "@/lib/arena-types";
import { formatRelativeMinutes, pickLocalized } from "@/lib/i18n";
import { canAccessReferee } from "@/lib/rbac";
import { getSportTheme } from "@/lib/sport-themes";
import { useArena, type LiveScoreActionType } from "../ArenaProvider";
import { EmptyState, SportGlyph, SportPatternSvg } from "./SportGraphics";
import { StatusBadge, TeamBadge } from "./StatusBadge";

type LiveTab =
  | "all"
  | "volleyball"
  | "cricket"
  | "football"
  | "kabaddi"
  | "basketball"
  | "athletics"
  | "completed";

export function SportScoreboard({ fixture }: { fixture: Fixture }) {
  const { locale, t, teams, currentUser, demoMode, triggerLiveEvent } = useArena();
  const theme = getSportTheme(fixture.sport);
  const homeTeam = teams.find((tm) => tm.id === fixture.homeTeamId);
  const awayTeam = teams.find((tm) => tm.id === fixture.awayTeamId);
  const ls = fixture.liveScore;
  const canScore = demoMode || canAccessReferee(currentUser?.role);

  const scoreActionsBySport: Record<
    string,
    { action: LiveScoreActionType; label: string; side?: "home" | "away" }[]
  > = {
    volleyball: [
      { action: "volleyball_point", label: "+1 Home Pt", side: "home" },
      { action: "volleyball_point", label: "+1 Away Pt", side: "away" },
      { action: "volleyball_set", label: "Home Set Won", side: "home" },
    ],
    cricket: [
      { action: "cricket_run_1", label: "+1 Run (Away)", side: "away" },
      { action: "cricket_four", label: "FOUR (+4)", side: "away" },
      { action: "cricket_six", label: "SIX (+6)", side: "away" },
      { action: "cricket_wicket", label: "WICKET!", side: "away" },
    ],
    football: [
      { action: "football_goal", label: "Home Goal", side: "home" },
      { action: "football_goal", label: "Away Goal", side: "away" },
      { action: "football_card", label: "Yellow Card", side: "away" },
    ],
    kabaddi: [
      { action: "kabaddi_raid", label: "Home Raid (+1)", side: "home" },
      { action: "kabaddi_super_raid", label: "Super Raid (+3)", side: "home" },
      { action: "kabaddi_tackle", label: "Away Tackle (+1)", side: "away" },
    ],
    basketball: [
      { action: "basketball_2pt", label: "Home +2", side: "home" },
      { action: "basketball_3pt", label: "Away +3", side: "away" },
    ],
  };

  const sportControls = scoreActionsBySport[fixture.sport] ?? [
    { action: "volleyball_point" as const, label: "+1 Home", side: "home" as const },
    { action: "volleyball_point" as const, label: "+1 Away", side: "away" as const },
  ];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="h-1.5 w-full" style={{ backgroundColor: theme.primaryColor }} />
      <SportPatternSvg sport={fixture.sport} className="absolute right-0 top-0 h-32 w-56 opacity-20" />

      <div className="relative z-10 space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <SportGlyph sport={fixture.sport} className="h-4 w-4 text-[#2FB373]" />
            <span>{t(`sports.${fixture.sport}`)}</span>
            <span className="text-[var(--muted)]">• {fixture.format}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[var(--muted)]">
              {t("fixtures.lastUpdated")}: {formatRelativeMinutes(ls.lastUpdated, locale)}
            </span>
            <StatusBadge status={fixture.status} />
          </div>
        </div>

        {/* Main Score Row */}
        <div className="grid grid-cols-3 items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
          <div className="flex items-center gap-2.5">
            <TeamBadge team={homeTeam} />
            <span className="truncate text-sm font-bold text-[var(--foreground)]">
              {homeTeam ? pickLocalized(homeTeam.name, locale) : "Home"}
            </span>
          </div>

          <div className="text-center">
            <div
              key={`${ls.homeScore}-${ls.awayScore}-${ls.lastUpdated}`}
              className="text-2xl font-extrabold tracking-tight text-[var(--foreground)] animate-score-pop sm:text-3xl"
            >
              {ls.homeScore} – {ls.awayScore}
            </div>
            <p className="mt-1 text-xs font-semibold text-[#2FB373]">
              {pickLocalized(ls.periodLabel, locale)}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 text-right">
            <span className="truncate text-sm font-bold text-[var(--foreground)]">
              {awayTeam ? pickLocalized(awayTeam.name, locale) : "Away"}
            </span>
            <TeamBadge team={awayTeam} />
          </div>
        </div>

        <p className="text-xs text-[var(--muted)]">{pickLocalized(ls.detailLine, locale)}</p>

        {/* Sport-Specific Score Details */}
        {fixture.sport === "volleyball" && ls.volleyballSets && (
          <div className="flex flex-wrap gap-2">
            {ls.volleyballSets.map((s, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs"
              >
                <span className="text-[var(--muted)]">Set {idx + 1}: </span>
                <strong className="text-[var(--foreground)]">
                  {s.home}–{s.away}
                </strong>
              </div>
            ))}
          </div>
        )}

        {fixture.sport === "cricket" && ls.cricketInnings && (
          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <span>
                <strong>Kovai:</strong> {ls.cricketInnings.homeRuns}/{ls.cricketInnings.homeWickets} ({ls.cricketInnings.homeOvers} ov)
              </span>
              <span>
                <strong>Madurai:</strong> {ls.cricketInnings.awayRuns}/{ls.cricketInnings.awayWickets} ({ls.cricketInnings.awayOvers} ov) • RR {ls.cricketInnings.runRate}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--muted)]">
              <span>Bat: {ls.cricketInnings.batsmen}</span>
              <span>Bowl: {ls.cricketInnings.bowler}</span>
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              <span className="text-[var(--muted)]">Recent balls:</span>
              {ls.cricketInnings.recentBalls.map((ball, i) => (
                <span
                  key={i}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                    ball === "W"
                      ? "bg-[#C8102E] text-[#F4F1EA]"
                      : ball === "6" || ball === "4"
                      ? "bg-[#1F5C42] text-[#F4F1EA]"
                      : "bg-[var(--surface-elevated)] text-[var(--foreground)]"
                  }`}
                >
                  {ball}
                </span>
              ))}
            </div>
          </div>
        )}

        {fixture.sport === "kabaddi" && ls.kabaddiStats && (
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-center text-xs">
            <div>
              <p className="text-[var(--muted)]">Raid Pts</p>
              <p className="font-bold">
                {ls.kabaddiStats.homeRaidPoints} – {ls.kabaddiStats.awayRaidPoints}
              </p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Tackle Pts</p>
              <p className="font-bold">
                {ls.kabaddiStats.homeTacklePoints} – {ls.kabaddiStats.awayTacklePoints}
              </p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Raid Timer</p>
              <p className="inline-flex items-center gap-1 font-bold text-[#C8102E]">
                <Timer className="h-3.5 w-3.5" />
                {ls.kabaddiStats.raidTimerSec}s
              </p>
            </div>
          </div>
        )}

        {fixture.sport === "athletics" && ls.athleticsLanes && (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs">
            {ls.athleticsLanes.map((lane) => (
              <div key={lane.lane} className="flex items-center justify-between px-3 py-2">
                <span>
                  <strong>Lane {lane.lane}:</strong> {pickLocalized(lane.athlete, locale)} ({lane.district})
                </span>
                <span className="font-bold text-[#2FB373]">
                  {lane.time} {lane.pb ? "• PB" : ""}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Recent Match Commentary Events */}
        {fixture.events.length > 0 && (
          <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
            <p className="text-xs font-bold text-[var(--foreground)]">
              {t("fixtures.liveCommentary")}
            </p>
            {fixture.events.slice(0, 4).map((ev) => (
              <div key={ev.id} className="flex items-start gap-2 text-xs">
                <span className="shrink-0 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] font-bold text-[#2FB373]">
                  {ev.minuteOrStage}
                </span>
                <span className="text-[var(--foreground)]">
                  {pickLocalized(ev.title, locale)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Interactive Demo / Referee Score Controls */}
        {canScore && (
          <div className="space-y-2 rounded-xl border border-[#1F5C42]/45 bg-[#1F5C42]/12 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#2FB373]">
                <Shield className="h-3.5 w-3.5" />
                {t("fixtures.demoScoreControls")}
              </span>
              <span className="rounded bg-[var(--surface)] px-2 py-0.5 text-[10px] text-[var(--muted)]">
                {t("common.demoOnly")}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sportControls.map((ctrl) => (
                <button
                  key={ctrl.label}
                  type="button"
                  onClick={() =>
                    triggerLiveEvent(fixture.id, ctrl.action, ctrl.side ?? "home")
                  }
                  className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--foreground)] transition hover:border-[#2FB373] active:scale-95"
                >
                  {ctrl.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => triggerLiveEvent(fixture.id, "timeout", "neutral" as "home")}
                className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
              >
                Timeout
              </button>
              <button
                type="button"
                onClick={() => triggerLiveEvent(fixture.id, "complete_match", "home")}
                className="inline-flex h-10 items-center rounded-xl bg-[#C8102E] px-3 text-xs font-semibold text-[#F4F1EA]"
              >
                Complete
              </button>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <Link
            href={`/${locale}/fixtures/${fixture.id}`}
            className="text-xs font-semibold text-[#2FB373] hover:underline"
          >
            {t("common.viewDetails")} →
          </Link>
        </div>
      </div>
    </div>
  );
}

export function LiveMatchClient({ singleFixtureId }: { singleFixtureId?: string }) {
  const { locale, t, fixtures, showToast } = useArena();
  const [activeTab, setActiveTab] = useState<LiveTab>("all");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [tickCount, setTickCount] = useState(0);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      setTickCount((c) => c + 1);
    }, 15000);
    return () => clearInterval(id);
  }, [autoRefresh]);

  const singleFixture = singleFixtureId
    ? fixtures.find((f) => f.id === singleFixtureId)
    : undefined;

  const list = useMemo(() => {
    const approved = fixtures.filter((f) => f.approved && !f.isDraft);
    if (activeTab === "completed") {
      return approved.filter((f) => f.status === "completed");
    }
    const liveOnes = approved.filter(
      (f) => f.status === "live" || f.status === "break" || f.status === "starting_soon"
    );
    if (activeTab === "all") return liveOnes;
    return liveOnes.filter((f) => f.sport === (activeTab as SportId));
  }, [fixtures, activeTab]);

  if (singleFixtureId) {
    if (!singleFixture) {
      return (
        <EmptyState
          variant="live"
          title={t("fixtures.noLiveMatches")}
          description={t("fixtures.noLiveHint")}
          actionLabel={t("navigation.live")}
          actionHref={`/${locale}/live`}
        />
      );
    }
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold">{pickLocalized(singleFixture.title, locale)}</h1>
          <button
            type="button"
            onClick={() => setAutoRefresh((p) => !p)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
          >
            {autoRefresh ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoRefresh ? t("fixtures.connected") : t("fixtures.paused")}
          </button>
        </div>
        <SportScoreboard fixture={singleFixture} />
      </div>
    );
  }

  const tabs: { id: LiveTab; label: string }[] = [
    { id: "all", label: t("common.all") },
    { id: "volleyball", label: t("sports.volleyball") },
    { id: "cricket", label: t("sports.cricket") },
    { id: "football", label: t("sports.football") },
    { id: "kabaddi", label: t("sports.kabaddi") },
    { id: "basketball", label: t("sports.basketball") },
    { id: "athletics", label: t("sports.athletics") },
    { id: "completed", label: t("fixtures.statusCompleted") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Radio className="h-5 w-5 text-[#C8102E]" />
          <h1 className="text-2xl font-bold">{t("navigation.live")}</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
              autoRefresh
                ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            {autoRefresh ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {t("fixtures.autoRefresh")}: {autoRefresh ? t("fixtures.connected") : t("fixtures.paused")}
          </button>

          <button
            type="button"
            onClick={() => {
              setTickCount((c) => c + 1);
              showToast({ title: t("fixtures.manualRefresh"), variant: "info" });
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t("common.refresh")} ({tickCount})
          </button>
        </div>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex h-10 shrink-0 items-center rounded-xl border px-3.5 text-xs font-semibold transition ${
              activeTab === tab.id
                ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          variant="live"
          title={t("fixtures.noLiveMatches")}
          description={t("fixtures.noLiveHint")}
          actionLabel={t("navigation.fixtures")}
          actionHref={`/${locale}/fixtures`}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {list.map((fix) => (
            <SportScoreboard key={fix.id} fixture={fix} />
          ))}
        </div>
      )}
    </div>
  );
}
