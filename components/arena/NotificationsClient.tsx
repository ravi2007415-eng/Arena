"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Sparkles } from "lucide-react";
import { formatRelativeMinutes, pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { EmptyState } from "./SportGraphics";

type NotifTab = "all" | "unread" | "fixtures" | "teams" | "tournaments" | "system";

export function NotificationsClient() {
  const {
    locale,
    t,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    pushNotification,
    notificationPrefs,
    updateNotificationPrefs,
    showToast,
  } = useArena();

  const [tab, setTab] = useState<NotifTab>("all");

  const filtered = useMemo(() => {
    if (tab === "unread") return notifications.filter((n) => !n.read);
    if (tab === "all") return notifications;
    return notifications.filter((n) => n.category === tab);
  }, [notifications, tab]);

  const tabs: { id: NotifTab; label: string }[] = [
    { id: "all", label: t("common.all") },
    { id: "unread", label: `${t("notifications.unread")} (${unreadNotificationCount})` },
    { id: "fixtures", label: t("notifications.catFixtures") },
    { id: "teams", label: t("notifications.catTeams") },
    { id: "tournaments", label: t("notifications.catTournaments") },
    { id: "system", label: t("notifications.catSystem") },
  ];

  const handleSendDemoAlert = () => {
    pushNotification({
      category: "fixtures",
      title: {
        en: "Match Alert: Erode Spikers vs Chennai Smashers",
        ta: "போட்டி அறிவிப்பு: ஈரோடு ஸ்பைக்கர்ஸ் vs சென்னை ஸ்மாஷர்ஸ்",
      },
      body: {
        en: "Set 4 reaching match point under VOC Park floodlights.",
        ta: "வ.உ.சி பூங்கா அரங்கில் 4-வது செட் இறுதிப் புள்ளிகளை நெருங்குகிறது.",
      },
      fixtureId: "fix-erode-volleyball-live",
    });
    showToast({ title: t("notifications.demoAlertSent"), variant: "success" });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#2FB373]" />
          <h1 className="text-2xl font-bold">{t("notifications.title")}</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSendDemoAlert}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#2FB373]" />
            {t("notifications.triggerDemoAlert")}
          </button>
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1F5C42] px-3 text-xs font-semibold text-[#F4F1EA]"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {t("notifications.markAllRead")}
          </button>
        </div>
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

      {filtered.length === 0 ? (
        <EmptyState
          variant="saved"
          title={t("notifications.noNotifications")}
          description={t("notifications.noNotificationsHint")}
          actionLabel={t("notifications.triggerDemoAlert")}
          onAction={handleSendDemoAlert}
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-3 rounded-2xl border p-4 ${
                n.read
                  ? "border-[var(--border)] bg-[var(--surface)]"
                  : "border-[#2FB373]/60 bg-[#1F5C42]/15"
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <span className="uppercase">{n.category}</span>
                  <span>• {formatRelativeMinutes(n.createdAt, locale)}</span>
                </div>
                <p className="font-bold text-[var(--foreground)]">
                  {pickLocalized(n.title, locale)}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {pickLocalized(n.body, locale)}
                </p>
                {n.fixtureId && (
                  <Link
                    href={`/${locale}/fixtures/${n.fixtureId}`}
                    className="inline-block pt-1 text-xs font-semibold text-[#2FB373] hover:underline"
                  >
                    {t("common.viewDetails")} →
                  </Link>
                )}
              </div>

              {!n.read && (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id)}
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
                >
                  <Check className="h-3.5 w-3.5" />
                  {t("notifications.markRead")}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Notification Preferences */}
      <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="text-sm font-bold">{t("notifications.preferences")}</h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(
            [
              ["matchReminders", "Match reminders"],
              ["liveScoreAlerts", "Live score alerts"],
              ["followedTeams", "Followed team fixtures"],
              ["districtUpdates", "New district fixtures"],
              ["weatherWarnings", "Weather & venue warnings"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-xs font-medium"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={notificationPrefs[key]}
                onChange={(e) => updateNotificationPrefs({ [key]: e.target.checked })}
                className="h-4 w-4 accent-[#1F5C42]"
              />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
