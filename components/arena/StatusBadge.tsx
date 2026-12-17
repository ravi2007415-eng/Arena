"use client";

import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  PauseCircle,
  Radio,
  Ticket,
} from "lucide-react";
import type { FixtureStatus, RegistrationStatus, Team } from "@/lib/arena-types";
import { useArena } from "../ArenaProvider";

export function StatusBadge({
  status,
  regStatus,
}: {
  status: FixtureStatus;
  regStatus?: RegistrationStatus;
}) {
  const { t } = useArena();

  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C8102E] px-2.5 py-1 text-xs font-bold text-[#F4F1EA]">
        <span className="h-2 w-2 rounded-full bg-[#F4F1EA] animate-live-dot" />
        <Radio className="h-3 w-3" aria-hidden="true" />
        {t("fixtures.statusLive")}
      </span>
    );
  }

  if (status === "starting_soon") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#C8102E]/15 px-2.5 py-1 text-xs font-semibold text-[var(--accent-crimson-text)]">
        <Clock className="h-3 w-3" aria-hidden="true" />
        {t("fixtures.statusStartingSoon")}
      </span>
    );
  }

  if (status === "break") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-300">
        <PauseCircle className="h-3 w-3" aria-hidden="true" />
        {t("fixtures.statusBreak")}
      </span>
    );
  }

  if (status === "completed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#1F5C42]/25 px-2.5 py-1 text-xs font-semibold text-[#2FB373]">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        {t("fixtures.statusCompleted")}
      </span>
    );
  }

  if (status === "postponed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-400">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        {t("fixtures.statusPostponed")}
      </span>
    );
  }

  if (status === "cancelled" || status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#C8102E]/20 px-2.5 py-1 text-xs font-semibold text-[var(--accent-crimson-text)]">
        <Ban className="h-3 w-3" aria-hidden="true" />
        {status === "rejected"
          ? t("fixtures.statusRejected")
          : t("fixtures.statusCancelled")}
      </span>
    );
  }

  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--foreground)]">
        <Clock className="h-3 w-3" aria-hidden="true" />
        {t("fixtures.statusPending")}
      </span>
    );
  }

  if (regStatus === "sold_out") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#C8102E]/40 bg-[#C8102E]/10 px-2.5 py-1 text-xs font-semibold text-[var(--accent-crimson-text)]">
        <Ticket className="h-3 w-3" aria-hidden="true" />
        {t("fixtures.statusSoldOut")}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#1F5C42]/45 bg-[#1F5C42]/15 px-2.5 py-1 text-xs font-semibold text-[#2FB373]">
      <CalendarClock className="h-3 w-3" aria-hidden="true" />
      {t("fixtures.statusUpcoming")}
    </span>
  );
}

export function TeamBadge({
  team,
  size = "md",
}: {
  team?: Team;
  size?: "sm" | "md" | "lg";
}) {
  const dim =
    size === "lg"
      ? "h-12 w-12 text-sm"
      : size === "sm"
      ? "h-8 w-8 text-[11px]"
      : "h-10 w-10 text-xs";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-[var(--border)] font-bold tracking-wide text-[#F4F1EA] transition-transform duration-150 group-hover:scale-105 ${dim}`}
      style={{
        backgroundColor: team?.primaryColor ?? "#1F5C42",
      }}
      aria-hidden="true"
    >
      {team?.shortName ?? "TN"}
    </span>
  );
}

export function TeamForm({ form }: { form: ("W" | "L" | "D")[] }) {
  return (
    <div className="flex items-center gap-1" aria-label="Recent team form">
      {form.slice(-5).map((item, idx) => (
        <span
          key={idx}
          className={`inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold ${
            item === "W"
              ? "bg-[#1F5C42] text-[#F4F1EA]"
              : item === "D"
              ? "bg-[var(--surface-elevated)] text-[var(--muted)]"
              : "bg-[#C8102E]/85 text-[#F4F1EA]"
          }`}
        >
          {item}
        </span>
      ))}
    </div>
  );
}
