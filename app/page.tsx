"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Filters } from "@/components/Filters";
import { PosterCard } from "@/components/PosterCard";
import { useApp } from "@/components/AppProviders";
import { SAMPLE_TOURNAMENTS } from "@/lib/sample-data";
import type { DateFilterPreset, SportType } from "@/lib/types";
import {
  getDistanceToDistrictKm,
  isUpcomingTournament,
  matchesDatePreset,
} from "@/lib/utils";

export default function HomePage() {
  const {
    t,
    todayIso,
    userLocation,
    requestNearMe,
    clearNearMe,
    blockedPostIds,
    blockedOrganizerIds,
    applyModeration,
  } = useApp();

  const [selectedSport, setSelectedSport] = useState<SportType | "All">("All");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("All");
  const [datePreset, setDatePreset] = useState<DateFilterPreset>("all");
  const [nearMeEnabled, setNearMeEnabled] = useState(false);
  const [showPreviewNote, setShowPreviewNote] = useState(true);

  const handleToggleNearMe = () => {
    if (nearMeEnabled) {
      setNearMeEnabled(false);
      clearNearMe();
      return;
    }
    setNearMeEnabled(true);
    if (!userLocation) {
      requestNearMe();
    }
  };

  const handleReset = () => {
    setSelectedSport("All");
    setSelectedDistrict("All");
    setDatePreset("all");
    setNearMeEnabled(false);
    clearNearMe();
  };

  const filteredTournaments = useMemo(() => {
    const items = SAMPLE_TOURNAMENTS.map(applyModeration)
      .filter((item) => {
        if (item.status !== "approved") return false;
        if (blockedPostIds.includes(item.id)) return false;
        if (blockedOrganizerIds.includes(item.organizer_id)) return false;
        if (todayIso && !isUpcomingTournament(item, todayIso)) return false;
        if (selectedSport !== "All" && item.sport !== selectedSport) return false;
        if (selectedDistrict !== "All" && item.district !== selectedDistrict) {
          return false;
        }
        if (todayIso && !matchesDatePreset(item, datePreset, todayIso)) return false;
        return true;
      })
      .map((item) => ({
        tournament: item,
        distanceKm: nearMeEnabled
          ? getDistanceToDistrictKm(userLocation, item.district)
          : null,
      }));

    items.sort((a, b) => {
      if (nearMeEnabled && userLocation) {
        const distA = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
        const distB = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
        if (distA !== distB) return distA - distB;
      }
      return a.tournament.start_date.localeCompare(b.tournament.start_date);
    });

    return items;
  }, [
    selectedSport,
    selectedDistrict,
    datePreset,
    nearMeEnabled,
    userLocation,
    todayIso,
    blockedPostIds,
    blockedOrganizerIds,
    applyModeration,
  ]);

  return (
    <div className="space-y-3">
      <Filters
        selectedSport={selectedSport}
        onSelectSport={setSelectedSport}
        selectedDistrict={selectedDistrict}
        onSelectDistrict={setSelectedDistrict}
        datePreset={datePreset}
        onSelectDatePreset={setDatePreset}
        nearMeEnabled={nearMeEnabled}
        onToggleNearMe={handleToggleNearMe}
        onReset={handleReset}
      />

      {/* Feed Heading */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4">
        <div className="flex items-baseline gap-2">
          <h1 className="text-base font-bold text-[var(--foreground)]">
            {t("upcomingFeed")}
          </h1>
          <span className="text-sm text-[var(--muted)]">
            ({filteredTournaments.length})
          </span>
        </div>

        <Link
          href="/search"
          aria-label="Open full search"
          className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded px-2 text-sm text-[var(--foreground)] hover:opacity-75"
        >
          <Search className="h-4 w-4" />
          <span>{t("navSearch")}</span>
        </Link>
      </div>

      {/* Edge-to-Edge Social Feed */}
      {filteredTournaments.length > 0 ? (
        <div className="space-y-2">
          {filteredTournaments.map(({ tournament, distanceKm }) => (
            <PosterCard
              key={tournament.id}
              tournament={tournament}
              distanceKm={distanceKm}
            />
          ))}
        </div>
      ) : (
        <div className="px-4 py-12 text-center">
          <p className="text-base font-bold text-[var(--foreground)]">
            {t("noTournamentsTitle")}
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("noTournamentsDesc")}
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-4 h-11 min-w-[44px] rounded bg-[#C8102E] px-5 text-sm text-[#F4F1EA]"
          >
            {t("resetFilters")}
          </button>
        </div>
      )}

      {showPreviewNote && (
        <div className="mx-3 flex items-center justify-between gap-2 text-xs text-[var(--muted)] sm:mx-4">
          <span className="truncate">
            {t("phase1Banner")}: {t("phase1BannerDesc")}
          </span>
          <button
            type="button"
            onClick={() => setShowPreviewNote(false)}
            aria-label="Dismiss note"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <footer className="px-3 py-4 text-center text-xs text-[var(--muted)] sm:px-4">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          <Link href="/about" className="inline-flex min-h-[44px] items-center hover:underline">
            About
          </Link>
          <Link href="/contact" className="inline-flex min-h-[44px] items-center hover:underline">
            Contact
          </Link>
          <Link href="/privacy" className="inline-flex min-h-[44px] items-center hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="inline-flex min-h-[44px] items-center hover:underline">
            Terms
          </Link>
        </div>
      </footer>
    </div>
  );
}
