"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import type { SportId } from "@/lib/arena-types";
import {
  buildAppleCalendarDataUrl,
  buildGoogleCalendarUrl,
  buildIcsContent,
} from "@/lib/calendar-utils";
import {
  formatLocaleDate,
  formatLocaleTime,
  formatLocaleWeekday,
  pickLocalized,
} from "@/lib/i18n";
import { getSportTheme, SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { EmptyState } from "./SportGraphics";

type CalView = "month" | "week" | "day" | "agenda";

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function CalendarClient() {
  const { locale, t, fixtures, venues, districts, addReminder, showToast } = useArena();
  const [view, setView] = useState<CalView>("month");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedIso, setSelectedIso] = useState<string>(() => toIso(new Date()));
  const [sportFilter, setSportFilter] = useState<SportId | "all">("all");
  const [districtFilter, setDistrictFilter] = useState<string>("all");

  const filteredFixtures = useMemo(
    () =>
      fixtures.filter((f) => {
        if (!f.approved || f.isDraft) return false;
        if (sportFilter !== "all" && f.sport !== sportFilter) return false;
        if (districtFilter !== "all" && f.districtId !== districtFilter) return false;
        return true;
      }),
    [fixtures, sportFilter, districtFilter]
  );

  const monthDays = useMemo(() => {
    const first = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const startOffset = first.getDay();
    const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - startOffset);
    return Array.from({ length: 35 }).map((_, i) => {
      const d = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      return {
        date: d,
        iso: toIso(d),
        inMonth: d.getMonth() === anchorDate.getMonth(),
      };
    });
  }, [anchorDate]);

  const weekDays = useMemo(() => {
    const start = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      anchorDate.getDate() - anchorDate.getDay()
    );
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return { date: d, iso: toIso(d) };
    });
  }, [anchorDate]);

  const shiftPeriod = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      if (view === "month") {
        return new Date(prev.getFullYear(), prev.getMonth() + dir, 1);
      }
      if (view === "week") {
        return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + dir * 7);
      }
      const next = new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + dir);
      setSelectedIso(toIso(next));
      return next;
    });
  };

  const monthLabel = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    month: "long",
    year: "numeric",
  }).format(anchorDate);

  const dayFixtures = filteredFixtures.filter((f) => f.date === selectedIso);

  const exportSingleIcs = (fixId: string) => {
    const fix = fixtures.find((f) => f.id === fixId);
    if (!fix) return;
    const v = venues.find((item) => item.id === fix.venueId);
    const ics = buildIcsContent(fix, v, locale);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fix.id}.ics`;
    link.click();
    URL.revokeObjectURL(url);
    showToast({ title: t("fixtures.exportIcs"), variant: "success" });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-5 w-5 text-[#2FB373]" />
          <h1 className="text-2xl font-bold">{t("navigation.calendar")}</h1>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-xs">
          {(
            [
              ["month", t("fixtures.monthView")],
              ["week", t("fixtures.weekView")],
              ["day", t("fixtures.dayView")],
              ["agenda", t("fixtures.agendaView")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`h-9 rounded-lg px-3 font-semibold transition ${
                view === id
                  ? "bg-[#1F5C42] text-[#F4F1EA]"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Date Navigation & Sport/District Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            aria-label={t("common.previous")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center text-sm font-bold">{monthLabel}</span>
          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            aria-label={t("common.next")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setAnchorDate(now);
              setSelectedIso(toIso(now));
            }}
            className="inline-flex h-10 items-center rounded-xl border border-[#2FB373]/50 bg-[#2FB373]/15 px-3 text-xs font-semibold text-[#2FB373]"
          >
            {t("common.today")}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label={t("navigation.sports")}
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value as SportId | "all")}
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
          >
            <option value="all">{t("common.all")} {t("navigation.sports")}</option>
            {SPORT_IDS.map((s) => (
              <option key={s} value={s}>
                {t(`sports.${s}`)}
              </option>
            ))}
          </select>

          <select
            aria-label={t("common.selectDistrict")}
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
          >
            <option value="all">{t("common.allDistricts")}</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {pickLocalized(d.name, locale)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Month View */}
      {view === "month" && (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--background)] text-center text-[11px] font-semibold text-[var(--muted)]">
            {weekDays.map((wd) => (
              <div key={wd.iso} className="py-2">
                {formatLocaleWeekday(wd.iso, locale)}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthDays.map((cell) => {
              const cellMatches = filteredFixtures.filter((f) => f.date === cell.iso);
              const isSelected = selectedIso === cell.iso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedIso(cell.iso)}
                  className={`min-h-[76px] border-b border-r border-[var(--border)] p-1.5 text-left transition hover:bg-[var(--background)] ${
                    !cell.inMonth ? "opacity-45" : ""
                  } ${isSelected ? "ring-2 ring-inset ring-[#2FB373]" : ""}`}
                >
                  <span className="block text-xs font-bold">{cell.date.getDate()}</span>
                  <div className="mt-1 space-y-1">
                    {cellMatches.slice(0, 2).map((m) => (
                      <div
                        key={m.id}
                        className="truncate rounded px-1 py-0.5 text-[10px] font-semibold text-[#17191B]"
                        style={{ backgroundColor: getSportTheme(m.sport).primaryColor }}
                      >
                        {pickLocalized(m.title, locale)}
                      </div>
                    ))}
                    {cellMatches.length > 2 && (
                      <span className="block text-[10px] text-[#2FB373]">
                        +{cellMatches.length - 2}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {view === "week" && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-7">
          {weekDays.map((wd) => {
            const matches = filteredFixtures.filter((f) => f.date === wd.iso);
            return (
              <div
                key={wd.iso}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"
              >
                <p className="text-xs font-bold text-[#2FB373]">
                  {formatLocaleWeekday(wd.iso, locale)} • {wd.date.getDate()}
                </p>
                <div className="mt-2 space-y-1.5">
                  {matches.length === 0 ? (
                    <p className="text-[11px] text-[var(--muted)]">—</p>
                  ) : (
                    matches.map((m) => (
                      <Link
                        key={m.id}
                        href={`/${locale}/fixtures/${m.id}`}
                        className="block rounded-xl border border-[var(--border)] bg-[var(--background)] p-2 text-xs hover:border-[#2FB373]"
                      >
                        <p className="font-bold">{pickLocalized(m.title, locale)}</p>
                        <p className="text-[11px] text-[var(--muted)]">{m.time}</p>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Day Fixtures OR Agenda View */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[var(--foreground)]">
          {view === "agenda"
            ? t("fixtures.upcomingTitle")
            : formatLocaleDate(selectedIso, locale)}
        </h2>

        {(view === "agenda" ? filteredFixtures : dayFixtures).length === 0 ? (
          <EmptyState
            variant="empty"
            title={t("fixtures.noFixturesFound")}
            description={t("fixtures.noResultsHint")}
            actionLabel={t("navigation.fixtures")}
            actionHref={`/${locale}/fixtures`}
          />
        ) : (
          <div className="space-y-2.5">
            {(view === "agenda" ? filteredFixtures : dayFixtures).map((fix) => {
              const v = venues.find((item) => item.id === fix.venueId);
              return (
                <div
                  key={fix.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <span
                      className="inline-block rounded px-2 py-0.5 text-[10px] font-bold text-[#17191B]"
                      style={{ backgroundColor: getSportTheme(fix.sport).primaryColor }}
                    >
                      {t(`sports.${fix.sport}`)}
                    </span>
                    <Link
                      href={`/${locale}/fixtures/${fix.id}`}
                      className="mt-1 block text-sm font-bold hover:underline"
                    >
                      {pickLocalized(fix.title, locale)}
                    </Link>
                    <p className="text-xs text-[var(--muted)]">
                      {formatLocaleDate(fix.date, locale)} • {formatLocaleTime(fix.time, locale)} •{" "}
                      {v ? pickLocalized(v.name, locale) : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <a
                      href={buildGoogleCalendarUrl(fix, v, locale)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] px-3 font-semibold hover:border-[#2FB373]"
                    >
                      {t("fixtures.addGoogleCal")}
                    </a>
                    <a
                      href={buildAppleCalendarDataUrl(fix, v, locale)}
                      download={`${fix.id}.ics`}
                      className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] px-3 font-semibold hover:border-[#2FB373]"
                    >
                      {t("fixtures.addAppleCal")}
                    </a>
                    <button
                      type="button"
                      onClick={() => exportSingleIcs(fix.id)}
                      className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--border)] px-3 font-semibold hover:border-[#2FB373]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      .ics
                    </button>
                    <button
                      type="button"
                      onClick={() => addReminder(fix.id, 60)}
                      className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#1F5C42] px-3 font-semibold text-[#F4F1EA]"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      {t("fixtures.setReminder")}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
