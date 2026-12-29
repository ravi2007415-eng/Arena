"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BellRing, CheckCheck, Heart, MessageCircle, RefreshCw, UserPlus } from "lucide-react";
import { formatRelativeMinutes } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";

type NotificationType = "like" | "comment" | "follow" | "reminder";

interface NotificationItem {
  id: string;
  actorId: string;
  actorName: string;
  actorInitials: string;
  type: NotificationType;
  postId: string | null;
  postTitle: string | null;
  read: boolean;
  createdAt: string;
}

const TYPE_ICONS = {
  like: Heart,
  comment: MessageCircle,
  follow: UserPlus,
  reminder: BellRing,
} as const;

export function NotificationsClient() {
  const { locale } = useArena();
  const ta = locale === "ta";
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);

  const loadNotifications = () => {
    setLoading(true);
    setLoadError(false);
    setNeedsSignIn(false);
    void fetch("/api/notifications", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          setNeedsSignIn(true);
          return;
        }
        if (!response.ok) throw new Error("Unable to load notifications");
        const payload = (await response.json()) as { data?: NotificationItem[]; unread?: number };
        setItems(Array.isArray(payload.data) ? payload.data : []);
        setUnread(typeof payload.unread === "number" ? payload.unread : 0);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    void fetch("/api/notifications", { cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 401) {
          setNeedsSignIn(true);
          return;
        }
        if (!response.ok) throw new Error("Unable to load notifications");
        const payload = (await response.json()) as { data?: NotificationItem[]; unread?: number };
        if (!active) return;
        setItems(Array.isArray(payload.data) ? payload.data : []);
        setUnread(typeof payload.unread === "number" ? payload.unread : 0);
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const markAllRead = () => {
    setItems((list) => list.map((item) => ({ ...item, read: true })));
    setUnread(0);
    void fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => undefined);
    window.dispatchEvent(new Event("arena:activity"));
  };

  const describe = (item: NotificationItem) => {
    if (item.type === "like") return ta ? "உங்கள் பதிவை விரும்பினார்" : "liked your post";
    if (item.type === "comment") return ta ? "உங்கள் பதிவில் கமெண்ட் செய்தார்" : "commented on your post";
    if (item.type === "reminder") return ta ? "நினைவூட்டல்: நீங்கள் பதிவு செய்த போட்டி விரைவில் தொடங்குகிறது" : "reminder: a match you registered for starts soon";
    return ta ? "உங்களைப் பின்தொடர ஆரம்பித்தார்" : "started following you";
  };

  return (
    <section className="px-3 py-5 sm:px-0" aria-labelledby="notifications-title">
      <div className="flex items-center justify-between gap-3 px-1">
        <h1 id="notifications-title" className="text-xl font-semibold">
          {ta ? "அறிவிப்புகள்" : "Notifications"}
        </h1>
        {unread > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-semibold"
          >
            <CheckCheck className="h-4 w-4" />
            {ta ? "எல்லாவற்றையும் படித்தது" : "Mark all read"}
          </button>
        )}
      </div>

      {loading ? (
        <div className="mt-3 space-y-1" aria-label={ta ? "ஏற்றுகிறது" : "Loading"}>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex animate-pulse items-center gap-3 border-b border-[var(--border)] py-3">
              <div className="h-11 w-11 rounded-full bg-[var(--surface-elevated)]" />
              <div className="space-y-2">
                <div className="h-3 w-40 rounded bg-[var(--surface-elevated)]" />
                <div className="h-2.5 w-24 rounded bg-[var(--surface-elevated)]" />
              </div>
            </div>
          ))}
        </div>
      ) : needsSignIn ? (
        <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
          <Bell className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
          <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
            {ta ? "அறிவிப்புகளைப் பார்க்க உள்நுழையவும்." : "Sign in to see your notifications."}
          </p>
          <Link href={`/${locale}/profile`} className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-action px-4 text-sm font-semibold text-white">
            {ta ? "உள்நுழை" : "Sign in"}
          </Link>
        </div>
      ) : items.length > 0 ? (
        <ul className="mt-2 divide-y divide-[var(--border)]">
          {items.map((item) => {
            const Icon = TYPE_ICONS[item.type];
            return (
              <li key={item.id}>
                <Link
                  href={item.postId ? `/${locale}/post/${item.postId}` : `/${locale}/profile`}
                  onClick={() => {
                    if (item.read) return;
                    setItems((list) => list.map((entry) => entry.id === item.id ? { ...entry, read: true } : entry));
                    setUnread((count) => Math.max(0, count - 1));
                    void fetch("/api/notifications", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: item.id }),
                    }).catch(() => undefined);
                    window.dispatchEvent(new Event("arena:activity"));
                  }}
                  className={`flex items-center gap-3 py-3 ${item.read ? "" : "bg-[var(--surface)]"}`}
                >
                  <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-linear-to-br from-indigo-500 to-fuchsia-700 text-xs font-bold text-white">
                    {item.actorInitials || "AR"}
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--background)]">
                      <Icon
                        className={`size-4 ${item.type === "like" ? "fill-rose-500 text-rose-500" : item.type === "reminder" ? "text-amber-500" : "text-link"}`}
                      />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-snug">
                      <span className="font-semibold">{item.actorName}</span> {describe(item)}
                    </span>
                    {item.postTitle && (
                      <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">{item.postTitle}</span>
                    )}
                    <time dateTime={item.createdAt} className="mt-0.5 block text-[11px] uppercase tracking-wide text-[var(--muted)]">
                      {formatRelativeMinutes(item.createdAt, locale)}
                    </time>
                  </span>
                  {!item.read && <span className="size-2.5 shrink-0 rounded-full bg-link" aria-label={ta ? "படிக்காதது" : "Unread"} />}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : loadError ? (
        <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
          <Bell className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
          <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
            {ta ? "ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்." : "Could not load. Please try again."}
          </p>
          <button type="button" onClick={loadNotifications} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
            <RefreshCw className="h-4 w-4" />
            {ta ? "மீண்டும் முயற்சி" : "Try again"}
          </button>
        </div>
      ) : (
        <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
          <Bell className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
          <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
            {ta ? "இன்னும் அறிவிப்புகள் இல்லை." : "No notifications yet."}
          </p>
        </div>
      )}
    </section>
  );
}
