"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, Bookmark, RotateCcw, Trash2 } from "lucide-react";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { SocialPostCard } from "./SocialPostCard";
import { EmptyState, SportGlyph } from "./SportGraphics";
import { TeamBadge } from "./StatusBadge";

type SavedTab = "posts" | "fixtures" | "teams" | "sports" | "tournaments" | "venues";

export function SavedClient() {
  const {
    locale,
    t,
    posts,
    fixtures,
    teams,
    tournaments,
    venues,
    savedPostIds,
    savedFixtureIds,
    savedVenueIds,
    followedTeamIds,
    followedSportIds,
    followedTournamentIds,
    toggleSaveVenue,
    toggleFollowTeam,
    toggleFollowSport,
    toggleFollowTournament,
    addReminder,
    reminders,
    demoMode,
    resetDemoData,
    askConfirm,
  } = useArena();

  const [tab, setTab] = useState<SavedTab>("posts");

  const savedPosts = posts.filter((p) => savedPostIds.includes(p.id));
  const savedFixtures = fixtures.filter((f) => savedFixtureIds.includes(f.id));
  const followedTeams = teams.filter((tm) => followedTeamIds.includes(tm.id));
  const followedTournaments = tournaments.filter((tr) =>
    followedTournamentIds.includes(tr.id)
  );
  const savedVenues = venues.filter((v) => savedVenueIds.includes(v.id));

  const tabs: { id: SavedTab; label: string; count: number }[] = [
    { id: "posts", label: t("social.filterAll"), count: savedPosts.length },
    { id: "fixtures", label: t("navigation.fixtures"), count: savedFixtures.length },
    { id: "teams", label: t("navigation.teams"), count: followedTeams.length },
    { id: "sports", label: t("navigation.sports"), count: followedSportIds.length },
    { id: "tournaments", label: t("navigation.tournaments"), count: followedTournaments.length },
    { id: "venues", label: t("navigation.venues"), count: savedVenues.length },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-[#2FB373]" />
          <h1 className="text-2xl font-bold">{t("navigation.saved")}</h1>
        </div>
        {demoMode && (
          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: t("common.resetDemoConfirmTitle"),
                description: t("common.resetDemoConfirmDesc"),
                confirmLabel: t("common.resetDemoData"),
                destructive: true,
                onConfirm: () => resetDemoData(false),
              })
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("common.resetDemoData")}
          </button>
        )}
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold ${
              tab === item.id
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            <span>{item.label}</span>
            <span className="rounded-full bg-[var(--background)]/40 px-1.5 py-0.5 text-[10px]">
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {tab === "posts" &&
        (savedPosts.length === 0 ? (
          <EmptyState
            variant="saved"
            title={t("fixtures.noSavedFixtures")}
            description={t("fixtures.noSavedHint")}
            actionLabel={t("navigation.home")}
            actionHref={`/${locale}`}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {savedPosts.map((post) => (
              <SocialPostCard key={post.id} post={post} />
            ))}
          </div>
        ))}

      {tab === "fixtures" &&
        (savedFixtures.length === 0 ? (
          <EmptyState
            variant="saved"
            title={t("fixtures.noSavedFixtures")}
            description={t("fixtures.noSavedHint")}
            actionLabel={t("navigation.fixtures")}
            actionHref={`/${locale}/fixtures`}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {savedFixtures.map((fix) => (
              <div key={fix.id} className="space-y-2">
                <FixtureCard fixture={fix} />
                <button
                  type="button"
                  onClick={() => addReminder(fix.id, 60)}
                  disabled={reminders.some((r) => r.fixtureId === fix.id)}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold disabled:opacity-60"
                >
                  <Bell className="h-3.5 w-3.5 text-[#2FB373]" />
                  {reminders.some((r) => r.fixtureId === fix.id)
                    ? t("fixtures.reminderAdded")
                    : t("fixtures.setReminder")}
                </button>
              </div>
            ))}
          </div>
        ))}

      {tab === "teams" &&
        (followedTeams.length === 0 ? (
          <EmptyState
            variant="saved"
            title={t("teams.noTeams")}
            description={t("fixtures.noSavedHint")}
            actionLabel={t("navigation.teams")}
            actionHref={`/${locale}/teams`}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {followedTeams.map((tm) => (
              <div
                key={tm.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <Link href={`/${locale}/teams/${tm.id}`} className="flex items-center gap-3">
                  <TeamBadge team={tm} />
                  <div>
                    <p className="font-bold">{pickLocalized(tm.name, locale)}</p>
                    <p className="text-xs text-[var(--muted)]">{t(`sports.${tm.sport}`)}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleFollowTeam(tm.id)}
                  aria-label={t("common.delete")}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] text-[#C8102E]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ))}

      {tab === "sports" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {followedSportIds.map((sp) => (
            <div
              key={sp}
              className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
            >
              <Link
                href={`/${locale}/sports/${sp}`}
                className="flex items-center gap-2 text-sm font-bold"
              >
                <SportGlyph sport={sp} className="h-4 w-4 text-[#2FB373]" />
                {t(`sports.${sp}`)}
              </Link>
              <button
                type="button"
                onClick={() => toggleFollowSport(sp)}
                aria-label={t("common.delete")}
                className="text-xs text-[#C8102E]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "tournaments" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {followedTournaments.map((tr) => (
            <div
              key={tr.id}
              className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <Link href={`/${locale}/tournaments/${tr.id}`} className="font-bold hover:underline">
                {pickLocalized(tr.name, locale)}
              </Link>
              <button
                type="button"
                onClick={() => toggleFollowTournament(tr.id)}
                className="text-[#C8102E]"
                aria-label={t("common.delete")}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "venues" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {savedVenues.map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <Link href={`/${locale}/venues/${v.id}`} className="font-bold hover:underline">
                {pickLocalized(v.name, locale)}
              </Link>
              <button
                type="button"
                onClick={() => toggleSaveVenue(v.id)}
                className="text-[#C8102E]"
                aria-label={t("common.delete")}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
