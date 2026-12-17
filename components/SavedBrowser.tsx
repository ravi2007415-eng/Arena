"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppProviders";
import { PosterCard } from "@/components/PosterCard";
import type { Tournament } from "@/lib/types";
import { isUpcomingTournament } from "@/lib/utils";

export function SavedBrowser({
  initialTournaments,
}: {
  initialTournaments: Tournament[];
}) {
  const {
    savedIds,
    toggleSave,
    t,
    todayIso,
    blockedPostIds,
    blockedOrganizerIds,
    applyModeration,
  } = useApp();

  const savedTournaments = useMemo(() => {
    return initialTournaments
      .map(applyModeration)
      .filter(
        (item) =>
          savedIds.includes(item.id) &&
          item.status === "approved" &&
          !blockedPostIds.includes(item.id) &&
          !blockedOrganizerIds.includes(item.organizer_id) &&
          (!todayIso || isUpcomingTournament(item, todayIso))
      );
  }, [
    initialTournaments,
    savedIds,
    todayIso,
    blockedPostIds,
    blockedOrganizerIds,
    applyModeration,
  ]);

  return (
    <div className="space-y-4 pb-6 pt-3">
      <div className="px-3 sm:px-4">
        <h1 className="text-lg font-bold text-[var(--foreground)]">
          {t("savedTitle")}
        </h1>
        <p className="text-sm text-[var(--muted)]">{t("savedSubtitle")}</p>
      </div>

      {savedTournaments.length > 0 ? (
        <div className="space-y-2">
          {savedTournaments.map((tournament) => (
            <div key={tournament.id} className="space-y-1">
              <PosterCard tournament={tournament} />
              <div className="flex justify-end px-3 sm:px-4">
                <button
                  type="button"
                  onClick={() => toggleSave(tournament.id)}
                  className="inline-flex h-11 min-w-[44px] items-center gap-1.5 px-2 text-sm text-[#C8102E] hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-4 py-14 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#1F5C42] text-[#F4F1EA]">
            <Bookmark className="h-5 w-5" />
          </div>
          <p className="text-base font-bold text-[var(--foreground)]">
            {t("noSavedTitle")}
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">{t("noSavedDesc")}</p>
          <Link
            href="/"
            className="mt-4 inline-flex h-11 min-w-[44px] items-center rounded bg-[#C8102E] px-5 text-sm text-[#F4F1EA]"
          >
            {t("browseFeed")}
          </Link>
        </div>
      )}
    </div>
  );
}
