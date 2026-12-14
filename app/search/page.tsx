"use client";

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

export default function SearchPage() {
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

  const [query, setQuery] = useState("");
  const [selectedSport, setSelectedSport] = useState<SportType | "All">("All");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("All");
  const [datePreset, setDatePreset] = useState<DateFilterPreset>("all");
  const [nearMeEnabled, setNearMeEnabled] = useState(false);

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
    setQuery("");
    setSelectedSport("All");
    setSelectedDistrict("All");
    setDatePreset("all");
    setNearMeEnabled(false);
    clearNearMe();
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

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
        if (q) {
          const haystack =
            `${item.title} ${item.sport} ${item.district} ${item.venue} ${item.organizer_name} ${item.category}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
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
    query,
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
    <div className="space-y-3 pb-6">
      <div className="px-3 pt-3 sm:px-4">
        <h1 className="text-lg font-bold text-[var(--foreground)]">
          Search Tournaments
        </h1>

        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="h-11 w-full rounded border border-[var(--border)] bg-[var(--surface)] pl-9 pr-11 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-0 top-0 inline-flex h-11 w-11 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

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

      <div className="px-3 sm:px-4">
        <p className="text-xs text-[var(--muted)]">
          {results.length} upcoming {results.length === 1 ? "tournament" : "tournaments"}
        </p>
      </div>

      {results.length > 0 ? (
        <div className="space-y-2">
          {results.map(({ tournament, distanceKm }) => (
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
    </div>
  );
}
