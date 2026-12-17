"use client";

import React, { useMemo, useState } from "react";
import { ClipboardCheck, ShieldAlert } from "lucide-react";
import { isoOffsetDate } from "@/lib/arena-seed";
import { canAccessReferee } from "@/lib/rbac";
import { useArena } from "../ArenaProvider";
import { SportScoreboard } from "./LiveMatchClient";
import { EmptyState } from "./SportGraphics";

type RefTab = "assigned" | "today" | "upcoming" | "scoring" | "completed";

export function RefereeClient() {
  const { locale, t, currentUser, demoMode, loginAsDemo, fixtures } = useArena();
  const [tab, setTab] = useState<RefTab>("scoring");
  const todayIso = isoOffsetDate(0);

  const list = useMemo(() => {
    const approved = fixtures.filter((f) => f.approved);
    if (tab === "today") return approved.filter((f) => f.date === todayIso);
    if (tab === "upcoming") return approved.filter((f) => f.status === "upcoming");
    if (tab === "scoring") return approved.filter((f) => f.status === "live" || f.status === "break");
    if (tab === "completed") return approved.filter((f) => f.status === "completed");
    return approved;
  }, [fixtures, tab, todayIso]);

  if (!canAccessReferee(currentUser?.role)) {
    return (
      <div className="space-y-4 rounded-2xl border border-[#C8102E]/40 bg-[#C8102E]/10 p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-6 w-6 shrink-0 text-[#C8102E]" />
          <div>
            <h1 className="text-lg font-bold">{t("common.permissionDenied")}</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t("common.permissionDeniedDesc")}
            </p>
          </div>
        </div>
        {demoMode && (
          <button
            type="button"
            onClick={() => loginAsDemo("referee@arena.demo")}
            className="inline-flex h-11 items-center rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            Switch to Referee Demo Account
          </button>
        )}
      </div>
    );
  }

  const tabs: { id: RefTab; label: string }[] = [
    { id: "scoring", label: t("tournaments.liveScoring") },
    { id: "assigned", label: "Assigned" },
    { id: "today", label: t("common.today") },
    { id: "upcoming", label: t("tournaments.upcoming") },
    { id: "completed", label: t("tournaments.completed") },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <ClipboardCheck className="h-5 w-5 text-[#2FB373]" />
        <h1 className="text-2xl font-bold">{t("navigation.referee")}</h1>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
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

      {list.length === 0 ? (
        <EmptyState
          variant="live"
          title={t("fixtures.noLiveMatches")}
          description={t("fixtures.noLiveHint")}
          actionLabel={t("navigation.fixtures")}
          actionHref={`/${locale}/fixtures`}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {list.map((fix) => (
            <SportScoreboard key={fix.id} fixture={fix} />
          ))}
        </div>
      )}
    </div>
  );
}
