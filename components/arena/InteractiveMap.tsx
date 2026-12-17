"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { MapPin, Navigation, ZoomIn, ZoomOut } from "lucide-react";
import type { Fixture, Venue } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { getSportTheme } from "@/lib/sport-themes";
import { haversineKm } from "@/lib/utils";
import { useArena } from "../ArenaProvider";
import { SportGlyph } from "./SportGraphics";

// Bounding box for Tamil Nadu projection (lat 8.0..13.6, lng 76.2..80.4)
const LAT_MIN = 7.9;
const LAT_MAX = 13.6;
const LNG_MIN = 76.1;
const LNG_MAX = 80.5;

function projectToSvg(lat: number, lng: number) {
  const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 520 + 40;
  const y = (1 - (lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * 520 + 30;
  return { x, y };
}

export function InteractiveMap({
  fixtures,
  radiusKm = 50,
  selectedVenueId,
  onSelectVenue,
}: {
  fixtures: Fixture[];
  radiusKm?: number;
  selectedVenueId?: string | null;
  onSelectVenue?: (venueId: string) => void;
}) {
  const { locale, t, venues, districts, userLocation } = useArena();
  const [zoom, setZoom] = useState(1);
  const [activeVenueId, setActiveVenueId] = useState<string | null>(
    selectedVenueId ?? null
  );

  // Cluster fixtures by venue so overlapping fixtures appear cleanly as grouped markers
  const venueClusters = useMemo(() => {
    const grouped = new Map<string, { venue: Venue; fixtures: Fixture[] }>();
    for (const fix of fixtures) {
      const v = venues.find((item) => item.id === fix.venueId);
      if (!v) continue;
      const existing = grouped.get(v.id);
      if (existing) {
        existing.fixtures.push(fix);
      } else {
        grouped.set(v.id, { venue: v, fixtures: [fix] });
      }
    }
    return Array.from(grouped.values());
  }, [fixtures, venues]);

  const activeCluster =
    venueClusters.find((c) => c.venue.id === (selectedVenueId ?? activeVenueId)) ??
    venueClusters[0] ??
    null;

  const userPoint = userLocation
    ? projectToSvg(userLocation.lat, userLocation.lng)
    : null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-2">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-[var(--foreground)]">
            Tamil Nadu Venue Map ({venueClusters.length} venues • {fixtures.length} matches)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out map"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in map"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#13171A] sm:aspect-[16/10]">
          <svg
            viewBox="0 0 600 580"
            className="h-full w-full transition-transform duration-300"
            style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
            role="img"
            aria-label="Interactive Tamil Nadu sports venue map"
          >
            {/* Subtle coordinate grid */}
            <g stroke="rgba(244,241,234,0.06)" strokeWidth="1">
              {[100, 200, 300, 400, 500].map((pos) => (
                <React.Fragment key={pos}>
                  <line x1={pos} y1="0" x2={pos} y2="580" />
                  <line x1="0" y1={pos} x2="600" y2={pos} />
                </React.Fragment>
              ))}
            </g>

            {/* Approximate Tamil Nadu coastline & silhouette */}
            <path
              d="M475 68 L495 110 L470 175 L465 250 L480 315 L445 365 L400 415 L335 480 L255 545 L215 520 L205 450 L165 395 L130 330 L115 260 L160 195 L230 140 L310 115 L395 85 Z"
              fill="rgba(31, 92, 66, 0.18)"
              stroke="#2FB373"
              strokeWidth="1.5"
              strokeOpacity="0.45"
            />

            {/* User Location & Radius Circle */}
            {userPoint && (
              <g>
                <circle
                  cx={userPoint.x}
                  cy={userPoint.y}
                  r={Math.max(18, radiusKm * 1.4)}
                  fill="rgba(47, 179, 115, 0.14)"
                  stroke="#2FB373"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />
                <circle cx={userPoint.x} cy={userPoint.y} r="7" fill="#38BDF8" stroke="#F4F1EA" strokeWidth="2" />
              </g>
            )}

            {/* Venue Cluster Pins */}
            {venueClusters.map(({ venue, fixtures: vFix }) => {
              const pos = projectToSvg(venue.lat, venue.lng);
              const primaryFix = vFix[0];
              const theme = getSportTheme(primaryFix.sport);
              const hasLive = vFix.some((f) => f.status === "live");
              const isSelected = activeCluster?.venue.id === venue.id;

              return (
                <g
                  key={venue.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  className="cursor-pointer"
                  onClick={() => {
                    setActiveVenueId(venue.id);
                    onSelectVenue?.(venue.id);
                  }}
                >
                  {hasLive && (
                    <circle
                      r="18"
                      fill="rgba(200, 16, 46, 0.35)"
                      className="animate-live-dot"
                    />
                  )}
                  <circle
                    r={isSelected ? 16 : 13}
                    fill={hasLive ? "#C8102E" : theme.primaryColor}
                    stroke="#F4F1EA"
                    strokeWidth={isSelected ? "3" : "2"}
                  />
                  <text
                    textAnchor="middle"
                    dy="4"
                    fill="#17191B"
                    fontSize="11"
                    fontWeight="bold"
                  >
                    {vFix.length > 1 ? vFix.length : primaryFix.sport[0].toUpperCase()}
                  </text>
                  <text
                    y="27"
                    textAnchor="middle"
                    fill="#F4F1EA"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {venue.districtId.charAt(0).toUpperCase() + venue.districtId.slice(1)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Selected Venue & Matches Panel / Bottom Sheet */}
      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        {activeCluster ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#2FB373]">
                  {districts.find((d) => d.id === activeCluster.venue.districtId)
                    ? pickLocalized(
                        districts.find((d) => d.id === activeCluster.venue.districtId)!.name,
                        locale
                      )
                    : activeCluster.venue.districtId}
                  {userLocation &&
                    ` • ${t("common.kmAway", {
                      km: Math.round(
                        haversineKm(
                          userLocation.lat,
                          userLocation.lng,
                          activeCluster.venue.lat,
                          activeCluster.venue.lng
                        )
                      ),
                    })}`}
                </p>
                <h3 className="text-base font-bold text-[var(--foreground)]">
                  {pickLocalized(activeCluster.venue.name, locale)}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {pickLocalized(activeCluster.venue.address, locale)}
                </p>
              </div>
              <MapPin className="h-5 w-5 shrink-0 text-[#C8102E]" />
            </div>

            <div className="space-y-2 border-t border-[var(--border)] pt-3">
              {activeCluster.fixtures.map((fix) => (
                <Link
                  key={fix.id}
                  href={`/${locale}/fixtures/${fix.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs hover:border-[#2FB373]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <SportGlyph sport={fix.sport} className="h-4 w-4 shrink-0 text-[#2FB373]" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--foreground)]">
                        {pickLocalized(fix.title, locale)}
                      </p>
                      <p className="text-[var(--muted)]">
                        {fix.date} • {fix.time}
                      </p>
                    </div>
                  </div>
                  {fix.status === "live" && (
                    <span className="shrink-0 rounded bg-[#C8102E] px-1.5 py-0.5 text-[10px] font-bold text-[#F4F1EA]">
                      LIVE
                    </span>
                  )}
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${activeCluster.venue.lat},${activeCluster.venue.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1F5C42] px-3 text-xs font-semibold text-[#F4F1EA]"
              >
                <Navigation className="h-3.5 w-3.5" />
                {t("common.getDirections")}
              </a>
              <Link
                href={`/${locale}/venues/${activeCluster.venue.id}`}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--border)] px-3 text-xs font-semibold text-[var(--foreground)]"
              >
                {t("common.viewDetails")}
              </Link>
            </div>
          </>
        ) : (
          <p className="text-sm text-[var(--muted)]">{t("fixtures.noFixturesFound")}</p>
        )}
      </div>
    </div>
  );
}
