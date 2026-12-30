"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Check, CircleUserRound, Clapperboard, Compass, Heart, House, Languages,
  LifeBuoy, Menu, Moon, RefreshCw, Send, Settings, ShieldCheck, SquarePlus, Sun, Trophy, X,
} from "lucide-react";
import { localizePath, stripLocalePrefix } from "@/lib/i18n";
import { canAccessAdmin } from "@/lib/rbac";
import { useArena } from "../ArenaProvider";
import { ArenaLogo } from "./ArenaLogo";
import { ToastContainer } from "./ToastContainer";
import { bindExistingPush } from "./push-client";

interface ActivityBadges {
  messages: number;
  alerts: number;
  requests: number;
}

const EMPTY_BADGES: ActivityBadges = { messages: 0, alerts: 0, requests: 0 };

export function AppShell({ children }: { children: ReactNode }) {
  const { locale, t, theme, toggleTheme, isOffline, currentUser } = useArena();
  const pathname = usePathname() ?? `/${locale}`;
  const router = useRouter();
  const path = stripLocalePrefix(pathname);
  const dialog = useRef<HTMLDialogElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const boundPushKey = useRef("");
  const [activity, setActivity] = useState<ActivityBadges>(EMPTY_BADGES);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const transitionLogo = useRef<HTMLDivElement>(null);
  const prevPathRef = useRef(pathname);

  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = transitionLogo.current?.animate(
      [{ opacity: 1, visibility: "visible" }, { opacity: 0, visibility: "visible" }],
      { duration: 300, easing: "ease-out" });
    return () => animation?.cancel();
  }, [pathname]);

  // Unread badges + reminder delivery + push re-attachment for the signed-in account.
  const signedIn = !!currentUser;
  const userId = currentUser?.id ?? "";
  useEffect(() => {
    if (!signedIn) {
      boundPushKey.current = "";
      return;
    }
    let active = true;
    const load = async () => {
      if (document.hidden || !navigator.onLine) return;
      try {
        const response = await fetch("/api/activity", { cache: "no-store" });
        if (!response.ok) return;
        const payload = (await response.json()) as Partial<ActivityBadges> & { key?: string | null };
        if (!active) return;
        setActivity({
          messages: Number(payload.messages) || 0,
          alerts: Number(payload.alerts) || 0,
          requests: Number(payload.requests) || 0,
        });
        if (payload.key) {
          const key = `${userId}:${locale}`;
          if (boundPushKey.current !== key) {
            boundPushKey.current = key;
            void bindExistingPush(locale);
          }
        }
      } catch {
        // Keep the last known badges until the next refresh.
      }
    };
    void load();
    const timer = setInterval(() => void load(), 20000);
    let scheduled: ReturnType<typeof setTimeout> | undefined;
    const onActivity = () => {
      clearTimeout(scheduled);
      scheduled = setTimeout(load, 180);
    };
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    window.addEventListener("arena:activity", onActivity);
    window.addEventListener("online", onActivity);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(scheduled);
      window.removeEventListener("arena:activity", onActivity);
      window.removeEventListener("online", onActivity);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [signedIn, userId, locale]);

  // Pull-to-refresh on touch devices. Only engages at the very top of the page.
  useEffect(() => {
    const node = mainRef.current;
    if (!node || !("ontouchstart" in window) || path === "/reels" || path === "/messages") return;
    let startY: number | null = null;
    let distance = 0;
    const onStart = (event: TouchEvent) => {
      distance = 0;
      if (event.touches.length !== 1 || window.scrollY > 0 || refreshing ||
          (event.target instanceof Element && event.target.closest("dialog, [role=dialog], input, textarea, video, .overflow-y-auto"))) {
        startY = null;
        return;
      }
      startY = event.touches[0].clientY;
      distance = 0;
    };
    const onMove = (event: TouchEvent) => {
      if (startY === null) return;
      const delta = event.touches[0].clientY - startY;
      if (delta <= 0 || window.scrollY > 0) {
        distance = 0;
        setPull(0);
        return;
      }
      distance = Math.min(96, delta * 0.5);
      setPull(distance);
    };
    const finish = () => {
      startY = null;
      if (distance >= 58) {
        distance = 0;
        setPull(0);
        setRefreshing(true);
        window.dispatchEvent(new Event("arena-refresh"));
        window.dispatchEvent(new Event("arena:activity"));
        router.refresh();
        setTimeout(() => setRefreshing(false), 900);
      } else {
        distance = 0;
        setPull(0);
      }
    };
    node.addEventListener("touchstart", onStart, { passive: true });
    node.addEventListener("touchmove", onMove, { passive: true });
    node.addEventListener("touchend", finish, { passive: true });
    node.addEventListener("touchcancel", finish, { passive: true });
    return () => {
      node.removeEventListener("touchstart", onStart);
      node.removeEventListener("touchmove", onMove);
      node.removeEventListener("touchend", finish);
      node.removeEventListener("touchcancel", finish);
    };
  }, [refreshing, router, path]);

  const triggerRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    window.dispatchEvent(new Event("arena-refresh"));
    window.dispatchEvent(new Event("arena:activity"));
    router.refresh();
    setTimeout(() => setRefreshing(false), 900);
  };

  const items = {
    home: ["/", t("navigation.home"), House],
    explore: ["/explore", t("navigation.explore"), Compass],
    reels: ["/reels", t("navigation.reels"), Clapperboard],
    sports: ["/sports", locale === "ta" ? "விளையாட்டு மையம்" : "Sports hub", Trophy],
    messages: ["/messages", t("navigation.messages"), Send],
    notifications: ["/notifications", t("navigation.notifications"), Heart],
    create: ["/post", t("navigation.createPost"), SquarePlus],
    profile: ["/profile", t("navigation.profile"), CircleUserRound],
  } as const;
  type Item = keyof typeof items;
  const badges = currentUser ? activity : EMPTY_BADGES;
  const counts: Partial<Record<Item, number>> = {
    messages: badges.messages,
    notifications: badges.alerts,
    profile: badges.requests,
  };
  const nav = (key: Item, compact = false) => {
    const [route, label, Icon] = items[key];
    const active = path === route;
    const count = counts[key] ?? 0;
    const badge = count > 0 ? (
      <span aria-hidden="true" className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-[#C8102E] px-1 text-[10px] leading-4 font-bold text-white">
        {count > 99 ? "99+" : count}
      </span>
    ) : null;
    return (
      <Link key={key} href={localizePath(route, locale)} aria-label={count ? `${label} (${count})` : label}
        onClick={event=>{
          if (!active || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || location.search) return;
          event.preventDefault();
          if (key==="reels") mainRef.current?.querySelector("[data-reels]")?.scrollTo({top:0});
          else window.scrollTo({top:0});
        }}
        aria-current={active ? "page" : undefined}
        className={compact ? "flex size-11 items-center justify-center justify-self-center" : "nav-item"}>
        <span className="relative inline-flex items-center justify-center">
          {currentUser && key === "profile" ? (
            <span className={`grid size-6 place-items-center rounded-full bg-action text-[10px] font-bold text-white ${active ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}>{currentUser.avatarInitials}</span>
          ) : (
            <Icon size={24} strokeWidth={active ? 2.6 : 1.85} fill={active && (key === "home" || key === "notifications") ? "currentColor" : "none"} />
          )}
          {badge}
        </span>
        {!compact && label}
      </Link>
    );
  };
  const mode = theme === "dark" ? t("common.lightMode") : t("common.darkMode");
  const toggle = (compact: boolean) => (
    <button type="button" className={compact ? "grid size-11 place-items-center" : "nav-item"} onClick={toggleTheme} aria-label={mode}>
      {theme === "dark" ? <Sun /> : <Moon />}{!compact && mode}
    </button>
  );
  const more = (compact: boolean) => (
    <button type="button" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" aria-label={t("navigation.menu")}
      className={compact ? "grid size-11 place-items-center" : "nav-item"}>
      <Menu />{!compact && t("navigation.menu")}
    </button>
  );
  const logo = (
    <Link href={`/${locale}`} className="flex items-center gap-2.5" aria-label="Arena">
      <ArenaLogo className="size-8" /><span className="brand-name">Arena</span>
    </Link>
  );
  return (
    <div className="min-h-dvh">
      <a href="#arena-main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-action focus:p-3 focus:text-white">
        {locale==="ta"?"உள்ளடக்கத்திற்குச் செல்":"Skip to content"}
      </a>
      <aside className="arena-sidebar fixed inset-y-0 left-0 z-40 hidden w-[240px] flex-col overflow-y-auto border-r border-line bg-background px-4 pt-9 pb-5 lg:flex">
        <div className="mb-9 px-3">{logo}</div>
        <nav className="space-y-1.5" aria-label={t("navigation.menu")}>
          {(Object.keys(items) as Item[]).map((key) => nav(key))}
        </nav>
        <div className="mt-auto grid gap-1 pt-6">{toggle(false)}{more(false)}</div>
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-background pr-1 pl-3 lg:hidden">
        {logo}
        <div className="flex items-center">
          {nav("sports", true)}{nav("notifications", true)}{nav("messages", true)}{more(true)}
        </div>
      </header>
      <main id="arena-main" tabIndex={-1} ref={mainRef} className="pb-[calc(env(safe-area-inset-bottom)+3.5rem)] lg:ml-[240px] lg:pb-0">
        {isOffline && <div role="status" className="bg-soft p-2 text-center text-xs">{t("common.offlineNotice")}</div>}
        {(pull > 4 || refreshing) && (
          <div
            role="status"
            aria-live="polite"
            style={{ transform: `translate(-50%, ${refreshing ? 0 : Math.max(0, pull - 28)}px)` }}
            className="pointer-events-none fixed top-16 left-1/2 z-50 flex items-center gap-2 rounded-full border border-line bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold shadow-lg transition-transform duration-150 lg:top-4"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
            {refreshing
              ? (locale === "ta" ? "புதுப்பிக்கிறது…" : "Refreshing…")
              : pull >= 58
                ? (locale === "ta" ? "புதுப்பிக்க விடுங்கள்" : "Release to refresh")
                : (locale === "ta" ? "புதுப்பிக்க இழுக்கவும்" : "Pull to refresh")}
          </div>
        )}
        {/* Invisible refresh button keeps keyboard users on parity with pull-to-refresh on mobile. */}
        <button
          type="button"
          onClick={triggerRefresh}
          aria-label={locale === "ta" ? "புதுப்பி" : "Refresh"}
          className="sr-only focus:not-sr-only focus:fixed focus:top-16 focus:left-1/2 focus:z-50 focus:-translate-x-1/2 focus:rounded-full focus:border focus:border-line focus:bg-[var(--surface)] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold"
        >
          {locale === "ta" ? "புதுப்பி" : "Refresh"}
        </button>
        <div className={`mx-auto w-full ${path === "/" ? "max-w-[900px]" : path === "/messages" ? "max-w-[960px]" : path === "/profile" && !currentUser ? "max-w-6xl" : ["/explore","/sports","/profile","/admin"].includes(path) ? "max-w-[680px]" : "max-w-[470px]"}`}>
          {children}
        </div>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-background pt-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)] lg:hidden" aria-label={t("navigation.menu")}>
        {(["home", "explore", "create", "reels", "profile"] as const).map((key) => nav(key, true))}
      </nav>
      <dialog ref={dialog} aria-label={t("navigation.menu")}
        onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}
        className="m-auto w-[min(92vw,360px)] rounded-2xl border border-line bg-[var(--surface)] text-foreground shadow-xl backdrop:bg-black/50">
        <div className="grid p-3">
          <div className="flex items-center justify-between pl-3">
            <h2 className="font-bold">{t("navigation.menu")}</h2>
            <button className="grid size-11 place-items-center" aria-label={t("common.close")} onClick={() => dialog.current?.close()}><X size={20} /></button>
          </div>
          <Link className="nav-item" href={`/${locale}/sports`} onClick={() => dialog.current?.close()}><Trophy />{locale === "ta" ? "விளையாட்டு மையம்" : "Sports hub"}</Link>
          <Link className="nav-item" href={`/${locale}/settings`} onClick={() => dialog.current?.close()}><Settings />{t("navigation.settings")}</Link>
          <Link className="nav-item" href="/contact" onClick={() => dialog.current?.close()}><LifeBuoy />{locale==="ta"?"உதவி மையம்":"Contact support"}</Link>
          {canAccessAdmin(currentUser?.role) && (
            <Link className="nav-item" href={`/${locale}/admin`} onClick={() => dialog.current?.close()}><ShieldCheck />{locale === "ta" ? "நிர்வாகம்" : "Admin"}</Link>
          )}
          {toggle(false)}
          <div className="mt-2 flex items-center gap-1 border-t border-line pt-2 pl-3">
            <Languages className="mr-2" />
            {(["en", "ta"] as const).map((value) => (
              <Link key={value} href={localizePath(pathname, value)} lang={value} aria-current={value === locale ? "true" : undefined}
                onClick={event => {
                  dialog.current?.close();
                  const { search, hash } = window.location;
                  if (search || hash) {
                    event.preventDefault();
                    router.push(`${localizePath(pathname, value)}${search}${hash}`);
                  }
                }}
                className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg text-sm hover:bg-soft">
                {value === locale && <Check size={16} className="text-link" />}{value === "en" ? "English" : "தமிழ்"}
              </Link>
            ))}
          </div>
        </div>
      </dialog>
        <div ref={transitionLogo}
          aria-hidden="true"
          className="pointer-events-none invisible fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-md"
        >
          <div className="flex flex-col items-center gap-3 rounded-3xl bg-black/40 p-6 shadow-2xl ring-1 ring-white/10">
            <ArenaLogo className="h-16 w-16" />
          </div>
        </div>
      <ToastContainer />
    </div>
  );
}
