"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Calendar,
  CloudSun,
  Download,
  Flag,
  MapPin,
  Navigation,
  Phone,
  Radio,
  Share2,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  buildAppleCalendarDataUrl,
  buildGoogleCalendarUrl,
  buildIcsContent,
} from "@/lib/calendar-utils";
import { REPORT_REASONS } from "@/lib/constants";
import {
  formatLocaleDate,
  formatLocaleTime,
  formatRelativeMinutes,
  pickLocalized,
} from "@/lib/i18n";
import { getSportTheme } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { InteractiveMap } from "./InteractiveMap";
import { SportScoreboard } from "./LiveMatchClient";
import { EmptyState, SportGlyph } from "./SportGraphics";
import { StatusBadge, TeamBadge } from "./StatusBadge";

type DetailTab =
  | "overview"
  | "liveScore"
  | "events"
  | "statistics"
  | "teams"
  | "venue"
  | "weather"
  | "updates";

export function FixtureDetailClient({ fixtureId }: { fixtureId: string }) {
  const {
    locale,
    t,
    fixtures,
    teams,
    venues,
    tournaments,
    districts,
    savedFixtureIds,
    toggleSaveFixture,
    reminders,
    addReminder,
    recordRecentlyViewed,
    submitReport,
    showToast,
  } = useArena();

  const fixture = fixtures.find((f) => f.id === fixtureId);
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportNotes, setReportNotes] = useState("");
  const [calendarMenuOpen, setCalendarMenuOpen] = useState(false);

  useEffect(() => {
    if (fixture) {
      recordRecentlyViewed(fixture.id);
    }
  }, [fixture, recordRecentlyViewed]);

  if (!fixture) {
    return (
      <EmptyState
        variant="empty"
        title={t("fixtures.noFixturesFound")}
        description={t("fixtures.noResultsHint")}
        actionLabel={t("navigation.fixtures")}
        actionHref={`/${locale}/fixtures`}
      />
    );
  }

  const theme = getSportTheme(fixture.sport);
  const homeTeam = teams.find((tm) => tm.id === fixture.homeTeamId);
  const awayTeam = teams.find((tm) => tm.id === fixture.awayTeamId);
  const venue = venues.find((v) => v.id === fixture.venueId);
  const tournament = tournaments.find((tr) => tr.id === fixture.tournamentId);
  const district = districts.find((d) => d.id === fixture.districtId);

  const isSaved = savedFixtureIds.includes(fixture.id);
  const hasReminder = reminders.some((r) => r.fixtureId === fixture.id);
  const isLiveOrDone =
    fixture.status === "live" ||
    fixture.status === "break" ||
    fixture.status === "completed";

  const visibleTabs: { id: DetailTab; label: string }[] = isLiveOrDone
    ? [
        { id: "overview", label: t("fixtures.overview") },
        { id: "liveScore", label: t("fixtures.liveScore") },
        { id: "events", label: t("fixtures.events") },
        { id: "statistics", label: t("fixtures.statistics") },
        { id: "teams", label: t("fixtures.teamsTab") },
        { id: "venue", label: t("fixtures.venueTab") },
        { id: "weather", label: t("fixtures.weather") },
      ]
    : [
        { id: "overview", label: t("fixtures.overview") },
        { id: "teams", label: t("fixtures.teamsTab") },
        { id: "venue", label: t("fixtures.venueTab") },
        { id: "weather", label: t("fixtures.weather") },
        { id: "updates", label: t("fixtures.updates") },
      ];

  const related = fixtures
    .filter(
      (f) =>
        f.id !== fixture.id &&
        f.approved &&
        (f.sport === fixture.sport || f.districtId === fixture.districtId)
    )
    .slice(0, 3);

  const handleDownloadIcs = () => {
    const ics = buildIcsContent(fixture, venue, locale);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fixture.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ title: t("fixtures.exportIcs"), variant: "success" });
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: pickLocalized(fixture.title, locale),
          url,
        });
        return;
      } catch {
        // Fallback
      }
    }
    await navigator.clipboard?.writeText(url);
    showToast({ title: t("common.linkCopied"), variant: "success" });
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitReport({
      targetType: "fixture",
      fixtureId: fixture.id,
      reason: { en: reportReason, ta: reportReason },
      notes: reportNotes.trim(),
    });
    setReportOpen(false);
    setReportNotes("");
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/${locale}/fixtures`}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--foreground)] hover:border-[#2FB373]"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("common.back")}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {isLiveOrDone && (
            <Link
              href={`/${locale}/fixtures/${fixture.id}/live`}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#C8102E] px-4 text-xs font-bold text-[#F4F1EA]"
            >
              <Radio className="h-4 w-4" />
              {t("fixtures.watchLive")}
            </Link>
          )}
          <button
            type="button"
            onClick={() => toggleSaveFixture(fixture.id)}
            className={`inline-flex h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold ${
              isSaved
                ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
            {isSaved ? t("common.saved") : t("common.save")}
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold"
          >
            <Share2 className="h-4 w-4" />
            {t("common.share")}
          </button>
        </div>
      </div>

      {/* Match Header Card */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="h-1.5 w-full" style={{ backgroundColor: theme.primaryColor }} />
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#17191B]"
                style={{ backgroundColor: theme.primaryColor }}
              >
                <SportGlyph sport={fixture.sport} className="h-4 w-4" />
              </span>
              <span>{t(`sports.${fixture.sport}`)}</span>
              <span className="text-[var(--muted)]">• {fixture.format}</span>
              {tournament && (
                <Link
                  href={`/${locale}/tournaments/${tournament.id}`}
                  className="text-[#2FB373] hover:underline"
                >
                  • {pickLocalized(tournament.name, locale)}
                </Link>
              )}
            </div>
            <StatusBadge status={fixture.status} regStatus={fixture.registrationStatus} />
          </div>

          <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 sm:grid-cols-3">
            <Link
              href={homeTeam ? `/${locale}/teams/${homeTeam.id}` : "#"}
              className="flex items-center gap-3 hover:opacity-90"
            >
              <TeamBadge team={homeTeam} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-[var(--foreground)]">
                  {homeTeam ? pickLocalized(homeTeam.name, locale) : "Home"}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {homeTeam ? `${homeTeam.wins}W - ${homeTeam.losses}L` : ""}
                </p>
              </div>
            </Link>

            <div className="text-center">
              <p className="text-2xl font-extrabold text-[var(--foreground)]">
                {isLiveOrDone
                  ? `${fixture.liveScore.homeScore} : ${fixture.liveScore.awayScore}`
                  : "VS"}
              </p>
              <p className="mt-1 text-xs font-medium text-[#2FB373]">
                {pickLocalized(fixture.liveScore.periodLabel, locale)}
              </p>
              <p className="text-[11px] text-[var(--muted)]">
                {formatLocaleDate(fixture.date, locale)} • {formatLocaleTime(fixture.time, locale)} IST
              </p>
            </div>

            <Link
              href={awayTeam ? `/${locale}/teams/${awayTeam.id}` : "#"}
              className="flex items-center justify-end gap-3 text-right hover:opacity-90"
            >
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-[var(--foreground)]">
                  {awayTeam ? pickLocalized(awayTeam.name, locale) : "Away"}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {awayTeam ? `${awayTeam.wins}W - ${awayTeam.losses}L` : ""}
                </p>
              </div>
              <TeamBadge team={awayTeam} size="lg" />
            </Link>
          </div>

          {/* Calendar & Reminder Action Row */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setCalendarMenuOpen((prev) => !prev)}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
              >
                <Calendar className="h-4 w-4" />
                {t("fixtures.addToCalendar")}
              </button>

              {calendarMenuOpen && (
                <div className="absolute left-0 z-20 mt-1.5 w-52 space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 text-xs shadow-xl">
                  <a
                    href={buildGoogleCalendarUrl(fixture, venue, locale)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[40px] items-center rounded-lg px-3 hover:bg-[var(--surface-elevated)]"
                  >
                    {t("fixtures.addGoogleCal")}
                  </a>
                  <a
                    href={buildAppleCalendarDataUrl(fixture, venue, locale)}
                    download={`${fixture.id}.ics`}
                    className="flex min-h-[40px] items-center rounded-lg px-3 hover:bg-[var(--surface-elevated)]"
                  >
                    {t("fixtures.addAppleCal")}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      handleDownloadIcs();
                      setCalendarMenuOpen(false);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-1.5 rounded-lg px-3 text-left hover:bg-[var(--surface-elevated)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t("fixtures.exportIcs")}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => addReminder(fixture.id, 60)}
              disabled={hasReminder}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 text-xs font-semibold disabled:opacity-60"
            >
              <Bell className="h-4 w-4 text-[#2FB373]" />
              {hasReminder ? t("fixtures.reminderAdded") : t("fixtures.setReminder")}
            </button>

            <a
              href={`tel:${fixture.contactPhone.replace(/[^\d+]/g, "")}`}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 text-xs font-semibold"
            >
              <Phone className="h-4 w-4 text-[#2FB373]" />
              {t("common.call")}
            </a>

            <button
              type="button"
              onClick={() => setReportOpen((prev) => !prev)}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#C8102E]/40 px-3.5 text-xs font-semibold text-[#C8102E]"
            >
              <Flag className="h-4 w-4" />
              {t("fixtures.reportIncorrect")}
            </button>
          </div>

          {reportOpen && (
            <form
              onSubmit={handleReportSubmit}
              className="space-y-2.5 rounded-xl border border-[#C8102E]/40 bg-[var(--background)] p-3.5 text-xs"
            >
              <p className="font-bold text-[#C8102E]">{t("fixtures.reportIncorrect")}</p>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                placeholder="Optional note..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5"
              />
              <button
                type="submit"
                className="inline-flex h-11 items-center rounded-xl bg-[#C8102E] px-4 font-semibold text-[#F4F1EA]"
              >
                {t("common.submit")}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Internal Detail Tabs */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex h-10 shrink-0 items-center rounded-xl border px-3.5 text-xs font-semibold transition ${
              activeTab === tab.id
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
            <h2 className="font-bold text-[var(--foreground)]">{t("fixtures.overview")}</h2>
            <p className="text-[var(--muted)]">{pickLocalized(fixture.description, locale)}</p>
            <dl className="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3 text-xs">
              <div>
                <dt className="text-[var(--muted)]">{t("fixtures.entryFee")}</dt>
                <dd className="font-bold">{pickLocalized(fixture.entryFee, locale)}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">{t("fixtures.tickets")}</dt>
                <dd className="font-bold">{pickLocalized(fixture.ticketInfo, locale)}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">{t("fixtures.officials")}</dt>
                <dd className="font-bold">{pickLocalized(fixture.refereeName, locale)}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">{t("fixtures.attendance")}</dt>
                <dd className="font-bold">{fixture.expectedAttendance.toLocaleString()}</dd>
              </div>
            </dl>
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
            <h2 className="flex items-center gap-2 font-bold">
              <MapPin className="h-4 w-4 text-[#C8102E]" />
              {venue ? pickLocalized(venue.name, locale) : t("fixtures.venueTab")}
            </h2>
            <p className="text-xs text-[var(--muted)]">
              {venue ? pickLocalized(venue.address, locale) : ""} •{" "}
              {district ? pickLocalized(district.name, locale) : fixture.districtId}
            </p>
            {venue && (
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${venue.lat},${venue.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
                >
                  <Navigation className="h-4 w-4" />
                  {t("common.getDirections")}
                </a>
                <Link
                  href={`/${locale}/venues/${venue.id}`}
                  className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold"
                >
                  {t("common.viewDetails")}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "liveScore" && <SportScoreboard fixture={fixture} />}

      {activeTab === "events" && (
        <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-sm font-bold">{t("fixtures.scoreTimeline")}</h2>
          {fixture.events.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">{t("fixtures.noLiveMatches")}</p>
          ) : (
            fixture.events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-xs"
              >
                <div>
                  <span className="font-bold text-[#2FB373]">{ev.minuteOrStage}</span>
                  <p className="mt-0.5 font-bold text-[var(--foreground)]">
                    {pickLocalized(ev.title, locale)}
                  </p>
                  <p className="text-[var(--muted)]">{pickLocalized(ev.description, locale)}</p>
                </div>
                <span className="shrink-0 text-[11px] text-[var(--muted)]">
                  {formatRelativeMinutes(ev.timestamp, locale)}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "statistics" && <SportScoreboard fixture={fixture} />}

      {activeTab === "teams" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[homeTeam, awayTeam].map(
            (team, idx) =>
              team && (
                <div
                  key={team.id ?? idx}
                  className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <TeamBadge team={team} />
                      <div>
                        <Link
                          href={`/${locale}/teams/${team.id}`}
                          className="text-sm font-bold hover:underline"
                        >
                          {pickLocalized(team.name, locale)}
                        </Link>
                        <p className="text-xs text-[var(--muted)]">
                          {t("teams.coach")}: {pickLocalized(team.coach, locale)}
                        </p>
                      </div>
                    </div>
                    <Users className="h-4 w-4 text-[var(--muted)]" />
                  </div>
                  <div className="divide-y divide-[var(--border)] text-xs">
                    {team.players.length === 0 ? (
                      <p className="py-2 text-[var(--muted)]">Squad roster posted at venue.</p>
                    ) : (
                      team.players.map((pl) => (
                        <div key={pl.id} className="flex items-center justify-between py-2">
                          <span>
                            #{pl.jerseyNumber} {pickLocalized(pl.name, locale)} •{" "}
                            <span className="text-[var(--muted)]">
                              {pickLocalized(pl.position, locale)}
                            </span>
                          </span>
                          <span className="font-semibold text-[#2FB373]">
                            {pickLocalized(pl.statsSummary, locale)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
          )}
        </div>
      )}

      {activeTab === "venue" && <InteractiveMap fixtures={[fixture]} selectedVenueId={fixture.venueId} />}

      {activeTab === "weather" && (
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-sm">
          <CloudSun className="h-8 w-8 text-[#2FB373]" />
          <div>
            <p className="font-bold">{t("fixtures.weather")}</p>
            <p className="text-[var(--muted)]">{pickLocalized(fixture.weather, locale)}</p>
          </div>
        </div>
      )}

      {activeTab === "updates" && (
        <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
          <div className="flex items-center gap-2 font-bold">
            <ShieldCheck className="h-4 w-4 text-[#2FB373]" />
            {t("fixtures.updates")}
          </div>
          <p className="text-xs text-[var(--muted)]">
            {pickLocalized(fixture.liveScore.detailLine, locale)}
          </p>
          {tournament?.announcements.map((ann, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-xs"
            >
              {pickLocalized(ann, locale)}
            </div>
          ))}
        </div>
      )}

      {/* Related Fixtures */}
      {related.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-bold text-[var(--foreground)]">
            {t("fixtures.relatedFixtures")}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {related.map((item) => (
              <FixtureCard key={item.id} fixture={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
