"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Download, Sparkles, Trophy } from "lucide-react";
import { formatLocaleDate, pickLocalized } from "@/lib/i18n";
import { getSportTheme } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { EmptyState, SportGlyph } from "./SportGraphics";

type TourTab = "featured" | "ongoing" | "upcoming" | "completed" | "mine";
type TourDetailTab =
  | "overview"
  | "fixtures"
  | "results"
  | "standings"
  | "bracket"
  | "teams"
  | "announcements"
  | "rules";

export function TournamentsIndexClient() {
  const { locale, t, tournaments, districts, currentUser, followedTournamentIds, toggleFollowTournament } =
    useArena();
  const [tab, setTab] = useState<TourTab>("featured");

  const filtered = useMemo(() => {
    if (tab === "mine") {
      return tournaments.filter(
        (tr) => tr.organizerId === currentUser?.id || followedTournamentIds.includes(tr.id)
      );
    }
    if (tab === "featured") return tournaments;
    return tournaments.filter((tr) => tr.status === tab);
  }, [tournaments, tab, currentUser, followedTournamentIds]);

  const tabs: { id: TourTab; label: string }[] = [
    { id: "featured", label: t("tournaments.featured") },
    { id: "ongoing", label: t("tournaments.ongoing") },
    { id: "upcoming", label: t("tournaments.upcoming") },
    { id: "completed", label: t("tournaments.completed") },
    { id: "mine", label: t("tournaments.myTournaments") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[#2FB373]" />
          <h1 className="text-2xl font-bold">{t("tournaments.title")}</h1>
        </div>
        <Link
          href={`/${locale}/organizer`}
          className="inline-flex h-10 items-center rounded-xl bg-[#1F5C42] px-3.5 text-xs font-semibold text-[#F4F1EA]"
        >
          {t("tournaments.submitFixture")}
        </Link>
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

      {filtered.length === 0 ? (
        <EmptyState
          variant="empty"
          title={t("tournaments.noTournaments")}
          description={t("fixtures.noResultsHint")}
          actionLabel={t("tournaments.featured")}
          onAction={() => setTab("featured")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((tr) => {
            const st = getSportTheme(tr.sport);
            const d = districts.find((item) => item.id === tr.districtId);
            const followed = followedTournamentIds.includes(tr.id);
            return (
              <div
                key={tr.id}
                className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: st.primaryColor }} />
                <div className="space-y-3 p-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#2FB373]">
                      <SportGlyph sport={tr.sport} className="h-4 w-4" />
                      {t(`sports.${tr.sport}`)} • {d ? pickLocalized(d.name, locale) : tr.districtId}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFollowTournament(tr.id)}
                      className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                        followed
                          ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                          : "border-[var(--border)] text-[var(--muted)]"
                      }`}
                    >
                      {followed ? <Check className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                      {followed ? t("common.following") : t("common.follow")}
                    </button>
                  </div>

                  <Link
                    href={`/${locale}/tournaments/${tr.id}`}
                    className="block text-lg font-bold hover:underline"
                  >
                    {pickLocalized(tr.name, locale)}
                  </Link>

                  <p className="text-xs text-[var(--muted)]">
                    {formatLocaleDate(tr.startDate, locale)} – {formatLocaleDate(tr.endDate, locale)} •{" "}
                    <strong className="text-[#2FB373]">{pickLocalized(tr.prizePool, locale)}</strong>
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TournamentDetailClient({ tournamentId }: { tournamentId: string }) {
  const {
    locale,
    t,
    tournaments,
    fixtures,
    teams,
    venues,
    followedTournamentIds,
    toggleFollowTournament,
    showToast,
  } = useArena();

  const tr = tournaments.find((item) => item.id === tournamentId);
  const [activeTab, setActiveTab] = useState<TourDetailTab>("overview");

  if (!tr) {
    return (
      <EmptyState
        variant="empty"
        title={t("tournaments.noTournaments")}
        description={t("fixtures.noResultsHint")}
        actionLabel={t("navigation.tournaments")}
        actionHref={`/${locale}/tournaments`}
      />
    );
  }

  const venue = venues.find((v) => v.id === tr.venueId);
  const trFixtures = fixtures.filter((f) => f.approved && f.tournamentId === tr.id);
  const completed = trFixtures.filter((f) => f.status === "completed");
  const trTeams = teams.filter((tm) => tr.teamIds.includes(tm.id));
  const followed = followedTournamentIds.includes(tr.id);

  const tabs: { id: TourDetailTab; label: string }[] = [
    { id: "overview", label: t("fixtures.overview") },
    { id: "fixtures", label: t("navigation.fixtures") },
    { id: "results", label: t("fixtures.results") },
    { id: "standings", label: t("tournaments.standings") },
    { id: "bracket", label: t("tournaments.bracket") },
    { id: "teams", label: t("navigation.teams") },
    { id: "announcements", label: t("tournaments.announcements") },
    { id: "rules", label: t("tournaments.rules") },
  ];

  const downloadRules = () => {
    const text = `${pickLocalized(tr.name, locale)}\n\n${pickLocalized(tr.rules, locale)}\n\nContact: ${tr.contactPhone}`;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${tr.id}-rules.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ title: t("tournaments.downloadRules"), variant: "success" });
  };

  return (
    <div className="space-y-5">
      <Link
        href={`/${locale}/tournaments`}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("common.back")}
      </Link>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#2FB373]">
              {t(`sports.${tr.sport}`)} • {tr.status.toUpperCase()}
            </p>
            <h1 className="mt-1 text-2xl font-bold">{pickLocalized(tr.name, locale)}</h1>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {t("tournaments.organizerLabel")}: {pickLocalized(tr.organizerName, locale)} •{" "}
              {venue ? pickLocalized(venue.name, locale) : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={() => toggleFollowTournament(tr.id)}
            className={`inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold ${
              followed
                ? "border border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "bg-[#1F5C42] text-[#F4F1EA]"
            }`}
          >
            {followed ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            {followed ? t("common.following") : t("common.follow")}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3 text-xs sm:grid-cols-4">
          <div>
            <span className="text-[var(--muted)]">{t("fixtures.entryFee")}</span>
            <p className="font-bold">{pickLocalized(tr.entryFee, locale)}</p>
          </div>
          <div>
            <span className="text-[var(--muted)]">Prize Pool</span>
            <p className="font-bold text-[#2FB373]">{pickLocalized(tr.prizePool, locale)}</p>
          </div>
          <div>
            <span className="text-[var(--muted)]">{t("tournaments.registrationStatus")}</span>
            <p className="font-bold uppercase">{tr.registrationStatus}</p>
          </div>
          <div>
            <span className="text-[var(--muted)]">Contact</span>
            <p className="font-bold">{tr.contactPhone}</p>
          </div>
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
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
          <p>{pickLocalized(tr.rules, locale)}</p>
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase text-[var(--muted)]">
              {t("tournaments.sponsors")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {tr.sponsors.map((sp) => (
                <span
                  key={sp}
                  className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1 text-xs font-semibold"
                >
                  {sp}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "fixtures" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {trFixtures.map((f) => (
            <FixtureCard key={f.id} fixture={f} />
          ))}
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

      {activeTab === "standings" && (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-xs">
          {tr.standings.length === 0 ? (
            <p className="p-4 text-[var(--muted)]">Knockout format (no league table).</p>
          ) : (
            tr.standings.map((row) => {
              const tm = teams.find((item) => item.id === row.teamId);
              return (
                <div key={row.teamId} className="flex items-center justify-between p-3.5">
                  <span className="font-bold">{tm ? pickLocalized(tm.name, locale) : row.teamId}</span>
                  <span>
                    P{row.played} • W{row.won} • L{row.lost} • <strong>{row.points} pts</strong> ({row.netMetric})
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === "bracket" && (
        <div className="space-y-2.5">
          {tr.bracket.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">League table stage active.</p>
          ) : (
            tr.bracket.map((b) => {
              const h = teams.find((tm) => tm.id === b.homeTeamId);
              const a = teams.find((tm) => tm.id === b.awayTeamId);
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#2FB373]">
                      {pickLocalized(b.round, locale)}
                    </p>
                    <p className="font-bold">
                      {h ? pickLocalized(h.name, locale) : b.homeTeamId} vs{" "}
                      {a ? pickLocalized(a.name, locale) : b.awayTeamId}
                    </p>
                  </div>
                  <span className="rounded bg-[#C8102E] px-2.5 py-1 text-xs font-bold text-[#F4F1EA]">
                    {b.scoreSummary}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === "teams" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {trTeams.map((tm) => (
            <Link
              key={tm.id}
              href={`/${locale}/teams/${tm.id}`}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[#2FB373]"
            >
              <p className="font-bold">{pickLocalized(tm.name, locale)}</p>
              <p className="text-xs text-[var(--muted)]">
                {tm.wins}W - {tm.losses}L
              </p>
            </Link>
          ))}
        </div>
      )}

      {activeTab === "announcements" && (
        <div className="space-y-2">
          {tr.announcements.map((a, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
            >
              {pickLocalized(a, locale)}
            </div>
          ))}
        </div>
      )}

      {activeTab === "rules" && (
        <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
          <p>{pickLocalized(tr.rules, locale)}</p>
          <button
            type="button"
            onClick={downloadRules}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            <Download className="h-4 w-4" />
            {t("tournaments.downloadRules")}
          </button>
        </div>
      )}
    </div>
  );
}
