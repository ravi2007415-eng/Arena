"use client";

import React, { useState } from "react";
import type { Fixture } from "@/lib/arena-types";
import { getSportTheme, SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";

export function FixtureActivityBarChart({ fixtures }: { fixtures: Fixture[] }) {
  const { locale, t } = useArena();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Group fixtures across next 7 dates
  const buckets = new Map<string, number>();
  for (const f of fixtures) {
    buckets.set(f.date, (buckets.get(f.date) ?? 0) + 1);
  }
  const entries = Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 7);

  if (entries.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--muted)]">
        {t("fixtures.noFixturesFound")}
      </div>
    );
  }

  const maxVal = Math.max(1, ...entries.map(([, count]) => count));

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[var(--foreground)]">
          {t("admin.activityChartTitle")}
        </h3>
        {hoveredIdx !== null && entries[hoveredIdx] && (
          <span className="rounded-lg bg-[var(--background)] px-2 py-0.5 text-xs font-semibold text-[#2FB373]">
            {entries[hoveredIdx][0]}: {entries[hoveredIdx][1]}
          </span>
        )}
      </div>

      <div className="flex h-36 items-end gap-2 pt-3" role="img" aria-label="Fixture activity chart">
        {entries.map(([dateStr, count], idx) => {
          const heightPct = Math.max(14, Math.round((count / maxVal) * 100));
          const label = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
            day: "numeric",
            month: "short",
          }).format(new Date(dateStr));

          return (
            <button
              key={dateStr}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              className="group flex flex-1 flex-col items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#2FB373]"
            >
              <span className="text-[11px] font-bold text-[var(--foreground)]">{count}</span>
              <div className="flex h-24 w-full items-end rounded-lg bg-[var(--background)] p-1">
                <div
                  className="w-full rounded-md bg-[#1F5C42] transition-all duration-200 group-hover:bg-[#2FB373]"
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="truncate text-[10px] text-[var(--muted)]">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SportDistributionChart({ fixtures }: { fixtures: Fixture[] }) {
  const { t } = useArena();
  const rows = SPORT_IDS.map((sport) => ({
    sport,
    count: fixtures.filter((f) => f.sport === sport).length,
    color: getSportTheme(sport).primaryColor,
  }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const maxVal = Math.max(1, ...rows.map((r) => r.count));

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h3 className="mb-3 text-sm font-bold text-[var(--foreground)]">
        {t("admin.sportDistTitle")}
      </h3>
      <div className="space-y-2.5">
        {rows.map((row) => (
          <div key={row.sport} className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="font-medium text-[var(--foreground)]">
                {t(`sports.${row.sport}`)}
              </span>
              <span className="font-bold text-[var(--muted)]">{row.count}</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--background)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round((row.count / maxVal) * 100)}%`,
                  backgroundColor: row.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DistrictActivityChart({ fixtures }: { fixtures: Fixture[] }) {
  const { locale, t, districts } = useArena();
  const counts = new Map<string, number>();
  for (const f of fixtures) {
    counts.set(f.districtId, (counts.get(f.districtId) ?? 0) + 1);
  }
  const rows = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxVal = Math.max(1, ...rows.map(([, c]) => c));

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h3 className="mb-3 text-sm font-bold text-[var(--foreground)]">
        {t("admin.districtDistTitle")}
      </h3>
      <div className="space-y-2.5">
        {rows.map(([districtId, count]) => {
          const d = districts.find((item) => item.id === districtId);
          return (
            <div key={districtId} className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="font-medium text-[var(--foreground)]">
                  {d ? d.name[locale] : districtId}
                </span>
                <span className="font-bold text-[var(--muted)]">{count}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--background)]">
                <div
                  className="h-full rounded-full bg-[#C8102E] transition-all duration-300"
                  style={{ width: `${Math.round((count / maxVal) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
