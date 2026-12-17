"use client";

import React from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { useArena } from "@/components/ArenaProvider";
import { SportGlyph, SportPatternSvg } from "@/components/arena/SportGraphics";
import { getSportTheme, SPORT_IDS } from "@/lib/sport-themes";

export default function LocaleSportsIndexPage() {
  const { locale, t, fixtures, followedSportIds, toggleFollowSport } = useArena();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--foreground)]">{t("sports.title")}</h1>
        <p className="text-sm text-[var(--muted)]">{t("sports.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SPORT_IDS.map((sport) => {
          const theme = getSportTheme(sport);
          const count = fixtures.filter((f) => f.sport === sport && f.approved).length;
          const liveCount = fixtures.filter(
            (f) => f.sport === sport && f.approved && f.status === "live"
          ).length;
          const isFollowed = followedSportIds.includes(sport);

          return (
            <div
              key={sport}
              className={`relative overflow-hidden rounded-2xl border border-[var(--border)] bg-gradient-to-br ${theme.gradient} p-4 transition hover:border-[#2FB373]`}
            >
              <SportPatternSvg sport={sport} className="absolute right-0 top-0 h-28 w-44 opacity-20" />
              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#17191B]"
                    style={{ backgroundColor: theme.primaryColor }}
                  >
                    <SportGlyph sport={sport} className="h-5 w-5" />
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFollowSport(sport)}
                    className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold ${
                      isFollowed
                        ? "border-[#2FB373] bg-[#2FB373]/20 text-[var(--foreground)]"
                        : "border-[var(--border)] bg-[var(--surface)]/80 text-[var(--muted)]"
                    }`}
                  >
                    {isFollowed ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                    {isFollowed ? t("common.following") : t("common.follow")}
                  </button>
                </div>

                <Link href={`/${locale}/sports/${sport}`} className="block">
                  <h2 className="text-lg font-bold text-[var(--foreground)] hover:underline">
                    {t(`sports.${sport}`)}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--muted)]">
                    {t(`sports.${sport}Desc`)}
                  </p>
                </Link>

                <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs">
                  <span className="text-[var(--muted)]">
                    {t("sports.upcomingCount", { count })}
                  </span>
                  {liveCount > 0 && (
                    <span className="rounded-full bg-[#C8102E] px-2 py-0.5 text-[10px] font-bold text-[#F4F1EA]">
                      {t("sports.liveCount", { count: liveCount })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
