"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check, CircleUserRound, Clapperboard, Compass, Heart, House, Languages,
  Menu, Moon, Send, Settings, ShieldCheck, SquarePlus, Sun, X,
} from "lucide-react";
import { localizePath, stripLocalePrefix } from "@/lib/i18n";
import { canAccessAdmin } from "@/lib/rbac";
import { useArena } from "../ArenaProvider";
import { ArenaLogo } from "./ArenaLogo";
import { ToastContainer } from "./ToastContainer";

export function AppShell({ children }: { children: ReactNode }) {
  const { locale, t, theme, toggleTheme, isOffline, currentUser } = useArena();
  const pathname = usePathname() ?? `/${locale}`;
  const path = stripLocalePrefix(pathname);
  const dialog = useRef<HTMLDialogElement>(null);
  const items = {
    home: ["/", t("navigation.home"), House],
    explore: ["/explore", t("navigation.explore"), Compass],
    reels: ["/reels", t("navigation.reels"), Clapperboard],
    messages: ["/messages", t("navigation.messages"), Send],
    notifications: ["/notifications", t("navigation.notifications"), Heart],
    create: ["/post", t("navigation.createPost"), SquarePlus],
    profile: ["/profile", t("navigation.profile"), CircleUserRound],
  } as const;
  type Item = keyof typeof items;
  const nav = (key: Item, compact = false) => {
    const [route, label, Icon] = items[key];
    const active = path === route;
    return (
      <Link key={key} href={localizePath(route, locale)} aria-label={label}
        aria-current={active ? "page" : undefined}
        className={compact ? "flex size-11 items-center justify-center justify-self-center" : "nav-item"}>
        {currentUser && key === "profile" ? (
          <span className={`grid size-6 place-items-center rounded-full bg-action text-[10px] font-bold text-white ${active ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}>{currentUser.avatarInitials}</span>
        ) : (
          <Icon size={24} strokeWidth={active ? 2.6 : 1.85} fill={active && (key === "home" || key === "notifications") ? "currentColor" : "none"} />
        )}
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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[240px] flex-col overflow-y-auto border-r border-line bg-background px-4 pt-9 pb-5 lg:flex">
        <div className="mb-9 px-3">{logo}</div>
        <nav className="space-y-1.5" aria-label={t("navigation.menu")}>
          {(Object.keys(items) as Item[]).map((key) => nav(key))}
        </nav>
        <div className="mt-auto grid gap-1 pt-6">{toggle(false)}{more(false)}</div>
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-background pr-1 pl-3 lg:hidden">
        {logo}
        <div className="flex items-center">
          {toggle(true)}{nav("notifications", true)}{nav("messages", true)}{more(true)}
        </div>
      </header>
      <main className="pb-[calc(env(safe-area-inset-bottom)+3.5rem)] lg:ml-[240px] lg:pb-0">
        {isOffline && <div className="bg-soft p-2 text-center text-xs">{t("common.offlineNotice")}</div>}
        <div className={`mx-auto w-full ${path === "/" ? "max-w-[900px]" : path === "/explore" || path === "/profile" ? "max-w-[680px]" : "max-w-[470px]"}`}>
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
          <Link className="nav-item" href={`/${locale}/settings`} onClick={() => dialog.current?.close()}><Settings />{t("navigation.settings")}</Link>
          {canAccessAdmin(currentUser?.role) && (
            <Link className="nav-item" href={`/${locale}/admin`} onClick={() => dialog.current?.close()}><ShieldCheck />{locale === "ta" ? "நிர்வாகம்" : "Admin"}</Link>
          )}
          {toggle(false)}
          <div className="mt-2 flex items-center gap-1 border-t border-line pt-2 pl-3">
            <Languages className="mr-2" />
            {(["en", "ta"] as const).map((value) => (
              <Link key={value} href={localizePath(pathname, value)} lang={value} onClick={() => dialog.current?.close()}
                className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg text-sm hover:bg-soft">
                {value === locale && <Check size={16} className="text-link" />}{value === "en" ? "English" : "தமிழ்"}
              </Link>
            ))}
          </div>
        </div>
      </dialog>
      <ToastContainer />
    </div>
  );
}
