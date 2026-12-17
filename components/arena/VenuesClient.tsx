"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bookmark, MapPin, Navigation, Phone } from "lucide-react";
import { pickLocalized } from "@/lib/i18n";
import { haversineKm } from "@/lib/utils";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { InteractiveMap } from "./InteractiveMap";
import { EmptyState, SportGlyph } from "./SportGraphics";

type VenueTab = "all" | "nearby" | "popular" | "by_district" | "saved";
type VenueDetailTab = "overview" | "fixtures" | "map" | "facilities" | "directions";

export function VenuesIndexClient() {
  const {
    locale,
    t,
    venues,
    districts,
    savedVenueIds,
    toggleSaveVenue,
    userLocation,
    requestLocation,
  } = useArena();

  const [tab, setTab] = useState<VenueTab>("all");
  const [districtFilter, setDistrictFilter] = useState("all");

  const filtered = useMemo(() => {
    let list = [...venues];
    if (tab === "saved") {
      list = list.filter((v) => savedVenueIds.includes(v.id));
    } else if (tab === "popular") {
      list.sort((a, b) => b.capacity - a.capacity);
    } else if (tab === "nearby" && userLocation) {
      list.sort(
        (a, b) =>
          haversineKm(userLocation.lat, userLocation.lng, a.lat, a.lng) -
          haversineKm(userLocation.lat, userLocation.lng, b.lat, b.lng)
      );
    }
    if (districtFilter !== "all") {
      list = list.filter((v) => v.districtId === districtFilter);
    }
    return list;
  }, [venues, tab, savedVenueIds, userLocation, districtFilter]);

  const tabs: { id: VenueTab; label: string }[] = [
    { id: "all", label: t("common.all") },
    { id: "nearby", label: t("teams.nearby") },
    { id: "popular", label: t("teams.popular") },
    { id: "by_district", label: t("teams.byDistrict") },
    { id: "saved", label: t("teams.savedVenues") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-[#C8102E]" />
          <h1 className="text-2xl font-bold">{t("teams.venuesTitle")}</h1>
        </div>
        <select
          aria-label={t("common.selectDistrict")}
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
        >
          <option value="all">{t("common.allDistricts")}</option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {pickLocalized(d.name, locale)}
            </option>
          ))}
        </select>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              if (item.id === "nearby" && !userLocation) requestLocation();
            }}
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
          variant="location"
          title={t("teams.noVenues")}
          description={t("fixtures.noResultsHint")}
          actionLabel={t("common.clearFilters")}
          onAction={() => {
            setTab("all");
            setDistrictFilter("all");
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((v) => {
            const d = districts.find((item) => item.id === v.districtId);
            const saved = savedVenueIds.includes(v.id);
            const distKm = userLocation
              ? Math.round(haversineKm(userLocation.lat, userLocation.lng, v.lat, v.lng))
              : null;
            return (
              <div
                key={v.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#2FB373]">
                        {d ? pickLocalized(d.name, locale) : v.districtId}
                        {distKm !== null && ` • ${t("common.kmAway", { km: distKm })}`}
                      </p>
                      <Link
                        href={`/${locale}/venues/${v.id}`}
                        className="mt-1 block text-base font-bold hover:underline"
                      >
                        {pickLocalized(v.name, locale)}
                      </Link>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSaveVenue(v.id)}
                      aria-label={t("common.save")}
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${
                        saved
                          ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                          : "border-[var(--border)] text-[var(--muted)]"
                      }`}
                    >
                      <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
                    </button>
                  </div>

                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {pickLocalized(v.address, locale)}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {v.sportsSupported.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-0.5 text-[11px]"
                      >
                        <SportGlyph sport={s} className="h-3 w-3 text-[#2FB373]" />
                        {t(`sports.${s}`)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                  <span className="text-[var(--muted)]">
                    {t("fixtures.capacity")}: {v.capacity.toLocaleString()}
                  </span>
                  <Link
                    href={`/${locale}/venues/${v.id}`}
                    className="font-semibold text-[#2FB373] hover:underline"
                  >
                    {t("common.viewDetails")} →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function VenueDetailClient({ venueId }: { venueId: string }) {
  const { locale, t, venues, fixtures, districts, savedVenueIds, toggleSaveVenue } = useArena();
  const venue = venues.find((v) => v.id === venueId);
  const [activeTab, setActiveTab] = useState<VenueDetailTab>("overview");

  if (!venue) {
    return (
      <EmptyState
        variant="location"
        title={t("teams.noVenues")}
        description={t("fixtures.noResultsHint")}
        actionLabel={t("navigation.venues")}
        actionHref={`/${locale}/venues`}
      />
    );
  }

  const district = districts.find((d) => d.id === venue.districtId);
  const venueFixtures = fixtures.filter((f) => f.approved && f.venueId === venue.id);
  const saved = savedVenueIds.includes(venue.id);

  const tabs: { id: VenueDetailTab; label: string }[] = [
    { id: "overview", label: t("fixtures.overview") },
    { id: "fixtures", label: t("navigation.fixtures") },
    { id: "map", label: t("fixtures.viewMap") },
    { id: "facilities", label: t("teams.facilities") },
    { id: "directions", label: t("common.getDirections") },
  ];

  return (
    <div className="space-y-5">
      <Link
        href={`/${locale}/venues`}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("common.back")}
      </Link>

      <section className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div>
          <p className="text-xs font-semibold text-[#2FB373]">
            {district ? pickLocalized(district.name, locale) : venue.districtId}
          </p>
          <h1 className="mt-1 text-2xl font-bold">{pickLocalized(venue.name, locale)}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">{pickLocalized(venue.address, locale)}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => toggleSaveVenue(venue.id)}
            className={`inline-flex h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold ${
              saved
                ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "border-[var(--border)]"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
            {saved ? t("common.saved") : t("common.save")}
          </button>

          <a
            href={`https://www.google.com/maps/search/?api=1&query=${venue.lat},${venue.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            <Navigation className="h-4 w-4" />
            {t("common.getDirections")}
          </a>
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
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-[var(--muted)]">{t("fixtures.capacity")}</p>
            <p className="font-bold">{venue.capacity.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">Phone</p>
            <a href={`tel:${venue.contactPhone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 font-bold text-[#2FB373]">
              <Phone className="h-3.5 w-3.5" />
              {venue.contactPhone}
            </a>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">{t("teams.accessibility")}</p>
            <p className="text-xs">{pickLocalized(venue.accessibility, locale)}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted)]">{t("teams.parking")}</p>
            <p className="text-xs">{pickLocalized(venue.parking, locale)}</p>
          </div>
        </div>
      )}

      {activeTab === "fixtures" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {venueFixtures.map((f) => (
            <FixtureCard key={f.id} fixture={f} />
          ))}
        </div>
      )}

      {(activeTab === "map" || activeTab === "directions") && (
        <InteractiveMap fixtures={venueFixtures} selectedVenueId={venue.id} />
      )}

      {activeTab === "facilities" && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {venue.facilities.map((fac, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm font-medium"
            >
              {pickLocalized(fac, locale)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
