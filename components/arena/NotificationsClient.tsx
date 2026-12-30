"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AtSign, Bell, BellRing, CheckCheck, ClipboardCheck, Heart, MessageCircle, Radio, RefreshCw, Trophy, UserPlus, Users,
} from "lucide-react";
import { formatRelativeMinutes } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";

type NotificationType =
  | "like" | "comment" | "follow" | "reminder" | "mention" | "registration" | "team" | "result" | "live";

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
  mention: AtSign,
  registration: ClipboardCheck,
  team: Users,
  result: Trophy,
  live: Radio,
} as const;

type Filter = "all" | "social" | "sports";

// Flat day buckets keep every row a direct `ul li a` link while making long lists scannable.
function bucket(createdAt: string, now: number) {
  const time = Date.parse(createdAt);
  if (!Number.isFinite(time)) return "earlier";
  if (now - time < 24 * 60 * 60 * 1000) return "today";
  if (now - time < 7 * 24 * 60 * 60 * 1000) return "week";
  return "earlier";
}

export function NotificationsClient() {
  const { locale, showToast, t } = useArena();
  const ta = locale === "ta";
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [now, setNow] = useState(0);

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
        setNow(Date.now());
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
        setNow(Date.now());
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const markRead = async (id?: string) => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        keepalive: true,
      });
      if (!response.ok) throw Error();
      setItems(list => list.map(item => !id || item.id === id ? { ...item, read: true } : item));
      setUnread(count => {
        if (!id) return 0;
        const target = items.find(item => item.id === id);
        return target && !target.read ? Math.max(0, count - 1) : count;
      });
      window.dispatchEvent(new Event("arena:activity"));
    } catch {
      showToast({ title: t("common.tryAgain"), variant: "error" });
    }
  };

  const describe = (item: NotificationItem) => {
    if (item.type === "like") return ta ? "உங்கள் பதிவை விரும்பினார்" : "liked your post";
    if (item.type === "comment") return ta ? "உங்கள் பதிவில் கமெண்ட் செய்தார்" : "commented on your post";
    if (item.type === "reminder") return ta ? "நினைவூட்டல்: நீங்கள் பதிவு செய்த போட்டி விரைவில் தொடங்குகிறது" : "reminder: a match you registered for starts soon";
    if (item.type === "mention") return ta ? "உங்களைக் குறிப்பிட்டார்" : "mentioned you";
    if (item.type === "registration") return ta ? "போட்டிப் பதிவைப் புதுப்பித்தார்" : "updated a match registration";
    if (item.type === "team") return ta ? "அணி தொடர்பான புதுப்பிப்பு" : "sent a team update";
    if (item.type === "result") return ta ? "போட்டி முடிவைப் பதிவிட்டார்" : "posted a match result";
    if (item.type === "live") return ta ? "நேரலை புள்ளிவிவரத்தைத் தொடங்கினார்" : "started live scoring";
    return ta ? "உங்களைப் பின்தொடர ஆரம்பித்தார்" : "started following you";
  };

  const counts = useMemo(() => ({
    all: items.length,
    social: items.filter(item => ["like", "comment", "follow", "mention"].includes(item.type)).length,
    sports: items.filter(item => ["reminder", "registration", "team", "result", "live"].includes(item.type)).length,
  }), [items]);

  const visible = useMemo(() => items.filter(item => {
    if (onlyUnread && item.read) return false;
    if (filter === "social") return ["like", "comment", "follow", "mention"].includes(item.type);
    if (filter === "sports") return ["reminder", "registration", "team", "result", "live"].includes(item.type);
    return true;
  }), [items, filter, onlyUnread]);

  const groups = useMemo(() => {
    const labels = {
      today: ta ? "கடந்த 24 மணி நேரம்" : "Last 24 hours",
      week: ta ? "கடந்த 7 நாட்கள்" : "Last 7 days",
      earlier: ta ? "முன்பு" : "Earlier",
    } as const;
    const out: { id: string; label: string; rows: NotificationItem[] }[] = [];
    for (const row of visible) {
      const id = bucket(row.createdAt, now);
      let group = out.find(entry => entry.id === id);
      if (!group) {
        group = { id, label: labels[id as keyof typeof labels], rows: [] };
        out.push(group);
      }
      group.rows.push(row);
    }
    return out;
  }, [visible, ta, now]);

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: ta ? "அனைத்தும்" : "All" },
    { id: "social", label: ta ? "சமூகம்" : "Social" },
    { id: "sports", label: ta ? "விளையாட்டு" : "Sports" },
  ];

  return (
    <section className="px-3 py-5 sm:px-0" aria-labelledby="notifications-title">
      <div className="flex items-center justify-between gap-3 px-1">
        <h1 id="notifications-title" className="text-xl font-semibold">
          {ta ? "அறிவிப்புகள்" : "Notifications"}
        </h1>
        {unread > 0 && (
          <button
            type="button"
            onClick={() => void markRead()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-semibold"
          >
            <CheckCheck className="h-4 w-4" />
            {ta ? "எல்லாவற்றையும் படித்தது" : "Mark all read"}
          </button>
        )}
      </div>

      {!loading && !needsSignIn && items.length > 0 && (
        <div className="mt-3 space-y-2 px-1">
          <div className="arena-row gap-2" role="group" aria-label={ta ? "அறிவிப்பு வகைகள்" : "Notification filters"}>
            {filters.map(item => (
              <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}
                className="arena-btn shrink-0 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background">
                {item.label} <span className="text-xs opacity-75 tabular-nums">{counts[item.id]}</span>
              </button>
            ))}
            <button type="button" aria-pressed={onlyUnread} onClick={() => setOnlyUnread(value => !value)}
              className="arena-btn ml-auto shrink-0 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background">
              {ta ? "படிக்காதவை" : "Unread"}
            </button>
          </div>
        </div>
      )}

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
      ) : visible.length > 0 ? (
        <div className="mt-2 space-y-4">
          {groups.map(group => (
            <section key={group.id} aria-label={group.label}>
              <h2 className="px-1 pb-1 text-xs font-bold tracking-wide text-[var(--muted)] uppercase">{group.label}</h2>
              <ul className="divide-y divide-[var(--border)]">
                {group.rows.map((item) => {
                  const Icon = TYPE_ICONS[item.type] ?? Bell;
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.postId ? `/${locale}/post/${item.postId}` : item.type === "team" ? `/${locale}/sports` : `/${locale}/u/${encodeURIComponent(item.actorId)}`}
                        onClick={() => { if (!item.read) void markRead(item.id); }}
                        className={`flex items-center gap-3 py-3 ${item.read ? "" : "bg-[var(--surface)]"}`}
                      >
                        <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-linear-to-br from-indigo-500 to-fuchsia-700 text-xs font-bold text-white">
                          {item.actorInitials || "AR"}
                          <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--background)]">
                            <Icon
                              className={`size-4 ${
                                item.type === "like" ? "fill-rose-500 text-rose-500" :
                                ["reminder", "result", "live"].includes(item.type) ? "text-amber-500" : "text-link"
                              }`}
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
                          <time dateTime={item.createdAt} className="mt-0.5 block text-[11px] tracking-wide text-[var(--muted)] uppercase">
                            {formatRelativeMinutes(item.createdAt, locale)}
                          </time>
                        </span>
                        {!item.read && <span className="size-2.5 shrink-0 rounded-full bg-link" aria-label={ta ? "படிக்காதது" : "Unread"} />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className="flex min-h-[35vh] flex-col items-center justify-center px-5 text-center">
          <Bell className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
          <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
            {ta ? "இந்த வடிகட்டலுக்கு அறிவிப்புகள் இல்லை." : "No notifications match these filters."}
          </p>
          <button type="button" onClick={() => { setFilter("all"); setOnlyUnread(false); }}
            className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
            {ta ? "அனைத்தையும் காட்டு" : "Show all"}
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
