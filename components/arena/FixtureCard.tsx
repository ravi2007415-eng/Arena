"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Calendar,
  ChevronDown,
  ChevronUp,
  Copy,
  MapPin,
  Radio,
  Share2,
} from "lucide-react";
import type { Fixture } from "@/lib/arena-types";
import { getFixtureDistanceKm } from "@/lib/fixture-query";
import {
  formatLocaleDate,
  formatLocaleTime,
  pickLocalized,
} from "@/lib/i18n";
import { getSportTheme } from "@/lib/sport-themes";
import { getDaysUntil, getTodayIsoDate } from "@/lib/utils";
import { useArena } from "../ArenaProvider";
import { SportGlyph, SportPatternSvg } from "./SportGraphics";
import { StatusBadge, TeamBadge, TeamForm } from "./StatusBadge";

export function FixtureCard({
  fixture,
  variant = "card",
}: {
  fixture: Fixture;
  variant?: "card" | "list";
}) {
  const {
    locale,
    t,
    teams,
    venues,
    tournaments,
    districts,
    savedFixtureIds,
    toggleSaveFixture,
    userLocation,
    showToast,
  } = useArena();

  const [expanded, setExpanded] = useState(false);

  const theme = getSportTheme(fixture.sport);
  const homeTeam = teams.find((tm) => tm.id === fixture.homeTeamId);
  const awayTeam = teams.find((tm) => tm.id === fixture.awayTeamId);
  const venue = venues.find((v) => v.id === fixture.venueId);
  const tournament = tournaments.find((tr) => tr.id === fixture.tournamentId);
  const district = districts.find((d) => d.id === fixture.districtId);

  const isSaved = savedFixtureIds.includes(fixture.id);
  const distanceKm = getFixtureDistanceKm(
    fixture,
    venues,
    userLocation?.lat,
    userLocation?.lng
  );

  const daysDiff = getDaysUntil(fixture.date, getTodayIsoDate());
  const countdownText =
    daysDiff === 0
      ? t("common.today")
      : daysDiff === 1
      ? t("common.tomorrow")
      : daysDiff > 1
      ? `${daysDiff}d`
      : null;

  const isLive = fixture.status === "live" || fixture.status === "break";
  const showScore = isLive || fixture.status === "completed";

  const detailHref = `/${locale}/fixtures/${fixture.id}`;
  const liveHref = `/${locale}/fixtures/${fixture.id}/live`;

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${detailHref}`
        : detailHref;
    const shareTitle = pickLocalized(fixture.title, locale);

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
    }
    showToast({ title: t("common.linkCopied"), variant: "success" });
  };

  if (variant === "list") {
    return (
      <article className="group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition duration-200 hover:border-[#2FB373]/70">
        <div
          className="absolute inset-y-0 left-0 w-1"
          style={{ backgroundColor: theme.primaryColor }}
        />
        <div className="flex flex-col gap-3 pl-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="inline-flex items-center gap-1 font-semibold"
                style={{ color: theme.primaryColor }}
              >
                <SportGlyph sport={fixture.sport} className="h-3.5 w-3.5" />
                {t(`sports.${fixture.sport}`)}
              </span>
              <span className="text-[var(--muted)]">• {fixture.format}</span>
              <StatusBadge status={fixture.status} regStatus={fixture.registrationStatus} />
            </div>

            <Link
              href={detailHref}
              className="block truncate text-base font-bold text-[var(--foreground)] hover:underline focus-visible:outline-2 focus-visible:outline-[#2FB373]"
            >
              {pickLocalized(fixture.title, locale)}
            </Link>

            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatLocaleDate(fixture.date, locale)} • {formatLocaleTime(fixture.time, locale)}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {venue ? pickLocalized(venue.name, locale) : ""},{" "}
                {district ? pickLocalized(district.name, locale) : fixture.districtId}
                {distanceKm !== null && ` (${t("common.kmAway", { km: distanceKm })})`}
              </span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {showScore && (
              <div
                key={`${fixture.liveScore.homeScore}-${fixture.liveScore.awayScore}`}
                className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-center font-bold text-[var(--foreground)] animate-score-pop"
              >
                {fixture.liveScore.homeScore} - {fixture.liveScore.awayScore}
              </div>
            )}

            <button
              type="button"
              onClick={() => toggleSaveFixture(fixture.id)}
              aria-label={isSaved ? t("common.unsave") : t("common.save")}
              aria-pressed={isSaved}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition duration-150 active:scale-95 ${
                isSaved
                  ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                  : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
            </button>

            <Link
              href={isLive ? liveHref : detailHref}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl px-3.5 text-xs font-semibold text-[#F4F1EA] ${
                isLive ? "bg-[#C8102E]" : "bg-[#1F5C42]"
              }`}
            >
              {isLive ? t("fixtures.watchLive") : t("common.viewDetails")}
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition duration-200 hover:-translate-y-0.5 hover:border-[#2FB373]/70">
      {/* Top Sport Stripe */}
      <div className="h-1 w-full" style={{ backgroundColor: theme.primaryColor }} />

      {/* Decorative Sport Pattern */}
      <SportPatternSvg
        sport={fixture.sport}
        className="pointer-events-none absolute -right-4 top-2 h-28 w-44 opacity-15"
      />

      <div className="relative z-10 flex flex-1 flex-col p-4">
        {/* Meta header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <span
              className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#17191B]"
              style={{ backgroundColor: theme.primaryColor }}
            >
              <SportGlyph sport={fixture.sport} className="h-3.5 w-3.5" />
            </span>
            <span className="text-[var(--foreground)]">{t(`sports.${fixture.sport}`)}</span>
            <span className="text-[var(--muted)]">• {fixture.format}</span>
          </div>

          <StatusBadge status={fixture.status} regStatus={fixture.registrationStatus} />
        </div>

        {/* Tournament Title */}
        {tournament && (
          <Link
            href={`/${locale}/tournaments/${tournament.id}`}
            className="mt-2 truncate text-xs font-medium text-[var(--muted)] hover:text-[#2FB373] hover:underline"
          >
            {pickLocalized(tournament.name, locale)}
          </Link>
        )}

        {/* Matchup Teams & Score */}
        <Link
          href={detailHref}
          className="mt-3 block rounded-xl border border-[var(--border)] bg-[var(--background)]/65 p-3 transition hover:border-[#2FB373]/50 focus-visible:outline-2 focus-visible:outline-[#2FB373]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <TeamBadge team={homeTeam} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--foreground)]">
                      {homeTeam ? pickLocalized(homeTeam.name, locale) : "Home"}
                    </p>
                    {homeTeam && <TeamForm form={homeTeam.recentForm} />}
                  </div>
                </div>
                {showScore && (
                  <span
                    key={`h-${fixture.liveScore.homeScore}`}
                    className="text-lg font-extrabold text-[var(--foreground)] animate-score-pop"
                  >
                    {fixture.liveScore.homeScore}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <TeamBadge team={awayTeam} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--foreground)]">
                      {awayTeam ? pickLocalized(awayTeam.name, locale) : "Away"}
                    </p>
                    {awayTeam && <TeamForm form={awayTeam.recentForm} />}
                  </div>
                </div>
                {showScore && (
                  <span
                    key={`a-${fixture.liveScore.awayScore}`}
                    className="text-lg font-extrabold text-[var(--foreground)] animate-score-pop"
                  >
                    {fixture.liveScore.awayScore}
                  </span>
                )}
              </div>
            </div>
          </div>

          <p className="mt-2 truncate border-t border-[var(--border)] pt-2 text-xs text-[var(--muted)]">
            {pickLocalized(fixture.liveScore.periodLabel, locale)}
          </p>
        </Link>

        {/* Date, Venue, Distance */}
        <div className="mt-3 space-y-1.5 text-xs text-[var(--muted)]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
              <Calendar className="h-3.5 w-3.5 text-[#2FB373]" />
              {formatLocaleDate(fixture.date, locale)} • {formatLocaleTime(fixture.time, locale)}
            </span>
            {countdownText && !isLive && (
              <span className="rounded bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--foreground)]">
                {countdownText}
              </span>
            )}
          </div>

          <p className="flex items-center gap-1.5 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C8102E]" />
            <span className="truncate">
              {venue ? pickLocalized(venue.name, locale) : ""},{" "}
              {district ? pickLocalized(district.name, locale) : fixture.districtId}
              {distanceKm !== null && ` • ${t("common.kmAway", { km: distanceKm })}`}
            </span>
          </p>
        </div>

        {/* Progressive disclosure extra info */}
        {expanded && (
          <div className="mt-3 space-y-1 rounded-xl border border-[var(--border)] bg-[var(--background)]/60 p-2.5 text-xs text-[var(--muted)]">
            <p>{pickLocalized(fixture.description, locale)}</p>
            <p>
              <strong className="text-[var(--foreground)]">{t("fixtures.entryFee")}:</strong>{" "}
              {pickLocalized(fixture.entryFee, locale)}
            </p>
            <p>
              <strong className="text-[var(--foreground)]">{t("fixtures.weather")}:</strong>{" "}
              {pickLocalized(fixture.weather, locale)}
            </p>
          </div>
        )}

        {/* Action Bar */}
        <div className="mt-3.5 flex items-center gap-2 border-t border-[var(--border)] pt-3">
          <button
            type="button"
            onClick={() => toggleSaveFixture(fixture.id)}
            aria-label={isSaved ? t("common.unsave") : t("common.save")}
            aria-pressed={isSaved}
            className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition duration-150 active:scale-95 ${
              isSaved
                ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "border-[var(--border)] text-[var(--foreground)] hover:border-[#2FB373]"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
            <span className="hidden sm:inline">
              {isSaved ? t("common.saved") : t("common.save")}
            </span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label={t("common.share")}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--foreground)] transition hover:border-[#2FB373]"
          >
            {typeof navigator !== "undefined" && "share" in navigator ? (
              <Share2 className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-label="Toggle quick match details"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          <Link
            href={isLive ? liveHref : detailHref}
            className={`inline-flex h-11 min-w-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#F4F1EA] transition hover:opacity-90 ${
              isLive ? "bg-[#C8102E]" : "bg-[#1F5C42]"
            }`}
          >
            {isLive && <Radio className="h-3.5 w-3.5" />}
            {isLive ? t("fixtures.watchLive") : t("common.viewDetails")}
          </Link>
        </div>
      </div>
    </article>
  );
}
