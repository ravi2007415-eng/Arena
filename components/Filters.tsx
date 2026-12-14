"use client";

import { Calendar, LocateFixed, MapPin, RotateCcw } from "lucide-react";
import { DISTRICT_NAMES, SPORTS } from "@/lib/constants";
import type { DateFilterPreset, SportType } from "@/lib/types";
import { useApp } from "./AppProviders";
import { SportIcon } from "./SportIcon";

interface FiltersProps {
  selectedSport: SportType | "All";
  onSelectSport: (sport: SportType | "All") => void;
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  datePreset: DateFilterPreset;
  onSelectDatePreset: (preset: DateFilterPreset) => void;
  nearMeEnabled: boolean;
  onToggleNearMe: () => void;
  onReset: () => void;
  compact?: boolean;
}

export function Filters({
  selectedSport,
  onSelectSport,
  selectedDistrict,
  onSelectDistrict,
  datePreset,
  onSelectDatePreset,
  nearMeEnabled,
  onToggleNearMe,
  onReset,
  compact = false,
}: FiltersProps) {
  const { lang, t, locationStatus, locationError } = useApp();

  const hasActiveFilter =
    selectedSport !== "All" ||
    selectedDistrict !== "All" ||
    datePreset !== "all" ||
    nearMeEnabled;

  return (
    <section
      aria-label="Tournament filters"
      className="w-full space-y-2 border-b border-[var(--border)] pb-3 pt-2"
    >
      {/* Small Round Sport Circles in a Sideways Swipe Row */}
      <div className="no-scrollbar flex w-full touch-pan-x items-start gap-3 overflow-x-auto overscroll-x-contain px-3 py-1 sm:px-4">
        <button
          type="button"
          onClick={() => onSelectSport("All")}
          className="flex min-h-[44px] min-w-[52px] shrink-0 flex-col items-center gap-1"
        >
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
              selectedSport === "All"
                ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[#1F5C42] text-[#F4F1EA]"
            }`}
          >
            <SportIcon sport="All" className="h-5 w-5" />
          </span>
          <span
            className={`text-xs ${
              selectedSport === "All"
                ? "text-[var(--foreground)]"
                : "text-[var(--muted)]"
            }`}
          >
            {t("allSports")}
          </span>
        </button>

        {SPORTS.map((sport) => {
          const active = selectedSport === sport.id;
          return (
            <button
              key={sport.id}
              type="button"
              onClick={() => onSelectSport(sport.id)}
              className="flex min-h-[44px] min-w-[52px] shrink-0 flex-col items-center gap-1"
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
                  active
                    ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                    : "border-[var(--border)] bg-[#1F5C42] text-[#F4F1EA]"
                }`}
              >
                <SportIcon sport={sport.id} className="h-5 w-5" />
              </span>
              <span
                className={`max-w-[68px] truncate text-xs ${
                  active ? "text-[var(--foreground)]" : "text-[var(--muted)]"
                }`}
              >
                {lang === "ta" ? sport.labelTa : sport.labelEn}
              </span>
            </button>
          );
        })}
      </div>

      {/* District, Date, and Near Me in One Compact Row */}
      <div className="flex w-full items-center gap-1.5 px-3 sm:px-4">
        <div className="relative flex min-w-0 flex-1 items-center">
          <MapPin className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--muted)]" />
          <select
            aria-label="Filter by Tamil Nadu district"
            value={selectedDistrict}
            onChange={(e) => onSelectDistrict(e.target.value)}
            className="h-11 w-full min-w-0 truncate appearance-none rounded border border-[var(--border)] bg-[var(--surface)] pl-7 pr-2 text-xs text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
          >
            <option value="All">{t("allDistricts")}</option>
            {DISTRICT_NAMES.map((district) => (
              <option key={district} value={district}>
                {district}
              </option>
            ))}
          </select>
        </div>

        <div className="relative flex min-w-0 flex-1 items-center">
          <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--muted)]" />
          <select
            aria-label="Filter by upcoming date"
            value={datePreset}
            onChange={(e) => onSelectDatePreset(e.target.value as DateFilterPreset)}
            className="h-11 w-full min-w-0 truncate appearance-none rounded border border-[var(--border)] bg-[var(--surface)] pl-7 pr-2 text-xs text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
          >
            <option value="all">{t("dateAll")}</option>
            <option value="this_week">{t("dateThisWeek")}</option>
            <option value="this_month">{t("dateThisMonth")}</option>
            <option value="open_registration">{t("dateOpenReg")}</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onToggleNearMe}
          disabled={locationStatus === "requesting"}
          aria-pressed={nearMeEnabled}
          aria-label={t("nearMe")}
          className={`inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1 rounded border px-2.5 text-xs transition ${
            nearMeEnabled
              ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[#1F5C42]"
          }`}
        >
          <LocateFixed className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap max-[359px]:hidden">
            {locationStatus === "requesting" ? "..." : t("nearMe")}
          </span>
        </button>

        {!compact && hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            aria-label={t("resetFilters")}
            title={t("resetFilters")}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[#C8102E]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {locationError && (
        <p className="px-3 text-xs text-[#C8102E] sm:px-4">{locationError}</p>
      )}
    </section>
  );
}
