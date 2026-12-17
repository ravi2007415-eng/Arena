"use client";

import React, { useMemo } from "react";
import { Compass, MapPin, Navigation } from "lucide-react";
import { pickLocalized } from "@/lib/i18n";
import { haversineKm } from "@/lib/utils";
import { useArena } from "../ArenaProvider";
import { FixtureCard } from "./FixtureCard";
import { InteractiveMap } from "./InteractiveMap";
import { SocialPostCard } from "./SocialPostCard";
import { EmptyState } from "./SportGraphics";

export function NearbyClient() {
  const {
    locale,
    t,
    posts,
    fixtures,
    venues,
    districts,
    manualDistrict,
    setManualDistrict,
    userLocation,
    locationStatus,
    requestLocation,
    selectedRadiusKm,
    setSelectedRadiusKm,
    hiddenPostIds,
  } = useArena();

  const origin = useMemo(() => {
    if (userLocation) return userLocation;
    const d = districts.find((x) => x.id === (manualDistrict ?? "erode")) ?? districts[0];
    return { lat: d.lat, lng: d.lng };
  }, [userLocation, districts, manualDistrict]);

  const nearbyPosts = useMemo(() => {
    return posts
      .filter((p) => p.approved && !hiddenPostIds.includes(p.id))
      .map((p) => {
        const venue = venues.find((v) => v.id === p.venueId);
        const dist = districts.find((d) => d.id === p.districtId);
        const lat = venue?.lat ?? dist?.lat ?? origin.lat;
        const lng = venue?.lng ?? dist?.lng ?? origin.lng;
        return {
          post: p,
          km: haversineKm(origin.lat, origin.lng, lat, lng),
        };
      })
      .filter((x) => x.km <= selectedRadiusKm)
      .sort((a, b) => a.km - b.km);
  }, [posts, hiddenPostIds, venues, districts, origin, selectedRadiusKm]);

  const nearbyFixtures = useMemo(() => {
    return fixtures
      .filter((f) => f.approved)
      .filter((f) => {
        const v = venues.find((x) => x.id === f.venueId);
        if (!v) return false;
        return haversineKm(origin.lat, origin.lng, v.lat, v.lng) <= selectedRadiusKm;
      });
  }, [fixtures, venues, origin, selectedRadiusKm]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
            <Navigation className="h-6 w-6 text-[#2FB373]" />
            {t("social.nearbyTitle")}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("social.happeningNearYou")} ({selectedRadiusKm} km)
          </p>
        </div>

        <button
          type="button"
          onClick={requestLocation}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1F5C42] px-4 text-xs font-bold text-[#F4F1EA]"
        >
          <Compass className="h-4 w-4" />
          {t("social.useCurrentLocation")}
        </button>
      </div>

      {locationStatus === "denied" && (
        <div className="rounded-2xl border border-[#C8102E]/40 bg-[#C8102E]/10 px-4 py-3 text-xs text-[var(--foreground)]">
          {t("common.locationDenied")}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#2FB373]" />
          <select
            aria-label={t("social.manualDistrict")}
            value={manualDistrict ?? ""}
            onChange={(e) => setManualDistrict(e.target.value || null)}
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-xs font-semibold"
          >
            <option value="">{t("social.allTamilNadu")}</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {pickLocalized(d.name, locale)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[5, 10, 25, 50].map((km) => (
            <button
              key={km}
              type="button"
              onClick={() => setSelectedRadiusKm(km)}
              className={`min-h-[38px] rounded-xl px-3 text-xs font-bold ${
                selectedRadiusKm === km
                  ? "bg-[#1F5C42] text-[#F4F1EA]"
                  : "border border-[var(--border)] text-[var(--muted)]"
              }`}
            >
              {km} km
            </button>
          ))}
        </div>
      </div>

      <InteractiveMap fixtures={nearbyFixtures} radiusKm={selectedRadiusKm} />

      <section className="space-y-3">
        <h2 className="text-lg font-bold">
          {t("social.nearbyMatches")} ({nearbyPosts.length} updates • {nearbyFixtures.length} fixtures)
        </h2>

        {nearbyPosts.length === 0 && nearbyFixtures.length === 0 ? (
          <EmptyState
            variant="location"
            title={t("fixtures.noResultsFound")}
            description={t("social.noNearbyPosts", { km: selectedRadiusKm })}
            actionLabel="Expand to 50 km"
            onAction={() => setSelectedRadiusKm(50)}
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {nearbyPosts.map(({ post }) => (
              <SocialPostCard key={post.id} post={post} />
            ))}
            {nearbyFixtures.map((f) => (
              <FixtureCard key={f.id} fixture={f} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
