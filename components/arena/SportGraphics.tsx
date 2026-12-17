"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  BellOff,
  Check,
  CircleDot,
  Flame,
  Footprints,
  Goal,
  MapPinOff,
  SearchX,
  Shield,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Volleyball,
  WifiOff,
  Wind,
} from "lucide-react";
import type { SportId } from "@/lib/arena-types";
import { getSportTheme } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";

export function SportGlyph({
  sport,
  className = "h-4 w-4",
}: {
  sport: SportId | string;
  className?: string;
}) {
  const id = sport.toLowerCase() as SportId;
  switch (id) {
    case "volleyball":
      return <Volleyball className={className} aria-hidden="true" />;
    case "cricket":
      return <Target className={className} aria-hidden="true" />;
    case "football":
      return <Goal className={className} aria-hidden="true" />;
    case "kabaddi":
      return <Flame className={className} aria-hidden="true" />;
    case "athletics":
      return <Timer className={className} aria-hidden="true" />;
    case "basketball":
      return <CircleDot className={className} aria-hidden="true" />;
    case "hockey":
      return <Shield className={className} aria-hidden="true" />;
    case "tennis":
      return <Activity className={className} aria-hidden="true" />;
    case "badminton":
      return <Wind className={className} aria-hidden="true" />;
    case "running":
      return <Footprints className={className} aria-hidden="true" />;
    default:
      return <Trophy className={className} aria-hidden="true" />;
  }
}

export function SportPatternSvg({
  sport,
  className = "",
}: {
  sport: SportId | string;
  className?: string;
}) {
  const theme = getSportTheme(sport);
  const id = sport.toLowerCase() as SportId;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 120"
      fill="none"
      className={`pointer-events-none select-none opacity-20 ${className}`}
    >
      {id === "volleyball" && (
        <g stroke={theme.primaryColor} strokeWidth="1.4">
          <rect x="14" y="16" width="212" height="88" rx="4" />
          <line x1="120" y1="12" x2="120" y2="108" strokeDasharray="3 3" />
          <line x1="85" y1="16" x2="85" y2="104" opacity="0.6" />
          <line x1="155" y1="16" x2="155" y2="104" opacity="0.6" />
          <circle cx="190" cy="36" r="14" />
          <path d="M178 30c8 5 16 5 24 0" />
        </g>
      )}
      {id === "cricket" && (
        <g stroke={theme.primaryColor} strokeWidth="1.4">
          <ellipse cx="120" cy="60" rx="96" ry="48" />
          <rect x="104" y="28" width="32" height="64" rx="2" />
          <line x1="98" y1="40" x2="142" y2="40" />
          <line x1="98" y1="80" x2="142" y2="80" />
          <circle cx="194" cy="32" r="12" />
          <path d="M187 24c4 6 4 10 0 16" strokeDasharray="2 2" />
        </g>
      )}
      {id === "football" && (
        <g stroke={theme.primaryColor} strokeWidth="1.4">
          <rect x="16" y="16" width="208" height="88" rx="3" />
          <line x1="120" y1="16" x2="120" y2="104" />
          <circle cx="120" cy="60" r="20" />
          <rect x="16" y="34" width="28" height="52" />
          <rect x="196" y="34" width="28" height="52" />
        </g>
      )}
      {id === "kabaddi" && (
        <g stroke={theme.primaryColor} strokeWidth="1.5">
          <rect x="18" y="18" width="204" height="84" rx="4" />
          <line x1="120" y1="18" x2="120" y2="102" />
          <line x1="82" y1="18" x2="82" y2="102" strokeDasharray="4 3" />
          <line x1="158" y1="18" x2="158" y2="102" strokeDasharray="4 3" />
          <line x1="48" y1="18" x2="48" y2="102" opacity="0.6" />
          <line x1="192" y1="18" x2="192" y2="102" opacity="0.6" />
        </g>
      )}
      {(id === "athletics" || id === "running") && (
        <g stroke={theme.primaryColor} strokeWidth="1.4">
          <path d="M10 30 Q120 12 230 30" />
          <path d="M10 48 Q120 30 230 48" />
          <path d="M10 66 Q120 48 230 66" />
          <path d="M10 84 Q120 66 230 84" />
          <line x1="186" y1="18" x2="186" y2="96" strokeDasharray="3 3" />
        </g>
      )}
      {(id === "basketball" ||
        id === "hockey" ||
        id === "tennis" ||
        id === "badminton" ||
        id === "other") && (
        <g stroke={theme.primaryColor} strokeWidth="1.4">
          <rect x="20" y="18" width="200" height="84" rx="6" />
          <line x1="120" y1="18" x2="120" y2="102" />
          <circle cx="120" cy="60" r="18" />
          <path d="M20 36h26a24 24 0 0 1 0 48H20" />
          <path d="M220 36h-26a24 24 0 0 0 0 48h26" />
        </g>
      )}
    </svg>
  );
}

export function SportHero({
  sport,
  liveCount,
  upcomingCount,
}: {
  sport: SportId;
  liveCount: number;
  upcomingCount: number;
}) {
  const { locale, t, followedSportIds, toggleFollowSport } = useArena();
  const theme = getSportTheme(sport);
  const isFollowed = followedSportIds.includes(sport);

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-[var(--border)] bg-gradient-to-br ${theme.gradient} p-5 sm:p-7`}
    >
      <SportPatternSvg
        sport={sport}
        className="absolute right-0 top-0 h-full w-64 sm:w-80"
      />

      <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#17191B] animate-sport-float"
              style={{ backgroundColor: theme.primaryColor }}
            >
              <SportGlyph sport={sport} className="h-5 w-5" />
            </span>
            <span className="rounded-full border border-[var(--border)] bg-[var(--background)]/75 px-3 py-1 text-xs font-medium text-[var(--foreground)]">
              {t("sports.liveCount", { count: liveCount })}
            </span>
            <span className="rounded-full border border-[var(--border)] bg-[var(--background)]/75 px-3 py-1 text-xs font-medium text-[var(--foreground)]">
              {t("sports.upcomingCount", { count: upcomingCount })}
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
            {t(`sports.${sport}`)}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            {t(`sports.${sport}Desc`)}
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {theme.formats.map((fmt) => (
              <span
                key={fmt}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-1 text-xs text-[var(--foreground)]"
              >
                {fmt}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/${locale}/fixtures?sport=${sport}`}
            className="inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-xl bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA] transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#2FB373]"
          >
            <Award className="h-4 w-4" />
            {t("sports.viewFixtures")}
          </Link>

          <button
            type="button"
            onClick={() => toggleFollowSport(sport)}
            className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${
              isFollowed
                ? "border-[#2FB373] bg-[#2FB373]/15 text-[var(--foreground)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[#2FB373]"
            }`}
          >
            {isFollowed ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            {isFollowed ? t("sports.followingSport") : t("sports.followSport")}
          </button>
        </div>
      </div>
    </section>
  );
}

export function EmptyState({
  variant = "empty",
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  secondaryLabel,
  onSecondary,
}: {
  variant?: "empty" | "search" | "saved" | "live" | "location" | "offline" | "error";
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const Icon =
    variant === "search"
      ? SearchX
      : variant === "location"
      ? MapPinOff
      : variant === "offline" || variant === "error"
      ? WifiOff
      : variant === "saved"
      ? BellOff
      : Trophy;

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-10 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1F5C42]/20 text-[#2FB373]">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <h3 className="text-base font-bold text-[var(--foreground)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--muted)]">{description}</p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          {actionLabel && actionHref && (
            <Link
              href={actionHref}
              className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA] transition hover:opacity-90"
            >
              {actionLabel}
            </Link>
          )}
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA] transition hover:opacity-90"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 text-sm font-medium text-[var(--foreground)] transition hover:border-[#2FB373]"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function LoadingSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <div className="flex justify-between">
            <div className="h-5 w-24 rounded bg-[var(--surface-elevated)]" />
            <div className="h-5 w-16 rounded bg-[var(--surface-elevated)]" />
          </div>
          <div className="h-12 w-full rounded-xl bg-[var(--surface-elevated)]" />
          <div className="h-4 w-3/4 rounded bg-[var(--surface-elevated)]" />
          <div className="flex gap-2 pt-2">
            <div className="h-10 flex-1 rounded-xl bg-[var(--surface-elevated)]" />
            <div className="h-10 w-10 rounded-xl bg-[var(--surface-elevated)]" />
          </div>
        </div>
      ))}
    </div>
  );
}
