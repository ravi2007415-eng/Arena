"use client";

import Link from "next/link";
import { BadgeCheck, Bookmark, Phone, Share2 } from "lucide-react";
import type { Tournament } from "@/lib/types";
import {
  buildWhatsAppShareUrl,
  formatDisplayDate,
  getDaysUntil,
} from "@/lib/utils";
import { useApp } from "./AppProviders";
import { PostSafetyMenu } from "./PostSafetyMenu";
import { SportIcon } from "./SportIcon";

interface PosterCardProps {
  tournament: Tournament;
  distanceKm?: number | null;
}

export function PosterCard({ tournament, distanceKm }: PosterCardProps) {
  const { isSaved, toggleSave, t, todayIso, origin } = useApp();
  const saved = isSaved(tournament.id);
  const daysLeft = todayIso
    ? getDaysUntil(tournament.last_register_date, todayIso)
    : null;

  const shareTarget = origin
    ? `${origin}/tournament/${tournament.id}`
    : `/tournament/${tournament.id}`;
  const shareHref = buildWhatsAppShareUrl(tournament, shareTarget);
  const telHref = `tel:${tournament.phone.replace(/[^\d+]/g, "")}`;

  return (
    <article className="border-b border-[var(--border)] pb-5">
      {/* 1. Organizer Avatar, Name, Days Left & Report/Block Menu */}
      <div className="px-3 py-2 sm:px-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1F5C42] text-[#F4F1EA]">
              <SportIcon sport={tournament.sport} className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="truncate text-sm font-bold text-[var(--foreground)]">
                  {tournament.organizer_name}
                </p>
                {tournament.verified_at && (
                  <BadgeCheck
                    className="h-4 w-4 shrink-0 text-[#1F5C42] dark:text-[#F4F1EA]"
                    aria-label={t("verified")}
                  />
                )}
              </div>
              <p className="truncate text-xs text-[var(--muted)]">
                {tournament.sport} • {tournament.district}
                {distanceKm !== null && distanceKm !== undefined
                  ? ` • ~${distanceKm} km`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {daysLeft !== null && (
              <span
                className={`text-xs ${
                  daysLeft >= 0 && daysLeft <= 5
                    ? "text-[#C8102E]"
                    : "text-[var(--muted)]"
                }`}
              >
                {daysLeft < 0
                  ? "Reg closed"
                  : daysLeft === 0
                  ? "Closes today"
                  : `${daysLeft}d left`}
              </span>
            )}
            <PostSafetyMenu tournament={tournament} />
          </div>
        </div>
      </div>

      {/* 2. Edge-to-Edge 4:5 Image */}
      <Link
        href={`/tournament/${tournament.id}`}
        className="block aspect-[4/5] w-full overflow-hidden bg-[#1F5C42]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={tournament.poster_url}
          alt={`${tournament.title} poster`}
          className="h-full w-full object-cover"
        />
      </Link>

      {/* 3. Icon Row: Save, Share, and Call + Details Link */}
      <div className="flex items-center justify-between px-1.5 pt-1 sm:px-2.5">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => toggleSave(tournament.id)}
            aria-label={saved ? t("saved") : t("save")}
            aria-pressed={saved}
            className={`inline-flex h-11 w-11 items-center justify-center transition ${
              saved
                ? "text-[#C8102E]"
                : "text-[var(--foreground)] hover:opacity-75"
            }`}
          >
            <Bookmark
              className="h-5 w-5"
              fill={saved ? "currentColor" : "none"}
            />
          </button>

          <a
            href={shareHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("shareWhatsapp")}
            className="inline-flex h-11 w-11 items-center justify-center text-[var(--foreground)] transition hover:opacity-75"
          >
            <Share2 className="h-5 w-5" />
          </a>

          <a
            href={telHref}
            aria-label={t("callOrganizer")}
            className="inline-flex h-11 w-11 items-center justify-center text-[var(--foreground)] transition hover:opacity-75"
          >
            <Phone className="h-5 w-5" />
          </a>
        </div>

        <Link
          href={`/tournament/${tournament.id}`}
          className="inline-flex min-h-[44px] min-w-[44px] items-center px-2.5 text-sm text-[#C8102E] hover:underline"
        >
          {t("viewDetails")}
        </Link>
      </div>

      {/* 4. Wrapping Caption: Title (bold), Date, District, Fee & Prize */}
      <div className="space-y-1 px-3 text-[15px] sm:px-4">
        <Link
          href={`/tournament/${tournament.id}`}
          className="inline-flex min-h-[44px] w-full items-center"
        >
          <h2 className="break-words text-base font-bold leading-snug text-[var(--foreground)]">
            {tournament.title}
          </h2>
        </Link>
        <p className="break-words text-sm text-[var(--muted)]">
          {formatDisplayDate(tournament.start_date)} • {tournament.district} •{" "}
          {t("entryFee")}: {tournament.entry_fee}
        </p>
        <p className="break-words text-sm text-[var(--foreground)]">
          {t("prizePool")}: {tournament.prize}
        </p>
      </div>
    </article>
  );
}
