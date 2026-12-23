"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CirclePlus,
  Compass,
  Home,
  Moon,
  MoreHorizontal,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import type { Locale } from "@/lib/arena-types";
import { localizePath, stripLocalePrefix } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { ArenaLogo } from "./ArenaLogo";
import { ToastContainer } from "./ToastContainer";

type IconComponent = typeof Home;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { locale, setLocale, t, theme, toggleTheme, isOffline, currentUser } = useArena();
  const pathname = usePathname() ?? `/${locale}`;
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const activePath = stripLocalePrefix(pathname);

  const navItems: { href: string; match: string; label: string; icon: IconComponent }[] = [
    { href: `/${locale}`, match: "/", label: t("navigation.home"), icon: Home },
    { href: `/${locale}/explore`, match: "/explore", label: t("navigation.explore"), icon: Compass },
    { href: `/${locale}/post`, match: "/post", label: t("navigation.createPost"), icon: CirclePlus },
    { href: `/${locale}/notifications`, match: "/notifications", label: t("navigation.notifications"), icon: Bell },
    { href: `/${locale}/profile`, match: "/profile", label: t("navigation.profile"), icon: UserRound },
  ];

  const isActive = (match: string) =>
    match === "/"
      ? activePath === "/" || activePath === "/home"
      : activePath === match || activePath.startsWith(`${match}/`);

  const changeLanguage = (nextLocale: Locale) => {
    setLocale(nextLocale, true);
    router.push(localizePath(pathname, nextLocale));
    setSettingsOpen(false);
  };

  const changeTheme = () => {
    toggleTheme();
  };

  const renderNavLink = (item: (typeof navItems)[number], mobile = false) => {
    const active = isActive(item.match);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-label={mobile ? item.label : undefined}
        aria-current={active ? "page" : undefined}
        className={mobile
          ? `flex min-h-11 min-w-11 items-center justify-center rounded-full transition-colors ${active ? "text-[var(--foreground)]" : "text-[var(--muted)]"}`
          : `flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors ${active ? "font-semibold text-[var(--foreground)]" : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"}`}
      >
        <item.icon className="h-[21px] w-[21px] shrink-0" strokeWidth={active ? 2.5 : 1.8} fill={active ? "currentColor" : "none"} />
        {!mobile && <span>{item.label}</span>}
      </Link>
    );
  };

  return (
    <div className="min-h-dvh overflow-x-clip bg-[var(--background)] text-[var(--foreground)]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[240px] flex-col border-r border-[var(--border)] bg-[var(--background)] px-4 py-6 lg:flex">
        <Link href={`/${locale}`} className="mb-8 flex h-11 items-center gap-3 px-2" aria-label="Arena home">
          <ArenaLogo className="h-9 w-9 shrink-0" />
          <span className="font-display text-[22px] font-bold tracking-tight">Arena</span>
        </Link>

        <nav className="space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => renderNavLink(item))}
          <Link
            href={`/${locale}/messages`}
            aria-current={isActive("/messages") ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors ${isActive("/messages") ? "font-semibold text-[var(--foreground)]" : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"}`}
          >
            <Send className="h-[21px] w-[21px] shrink-0" strokeWidth={isActive("/messages") ? 2.5 : 1.8} />
            <span>{locale === "ta" ? "செய்திகள்" : "Messages"}</span>
          </Link>
        </nav>

        <div className="relative mt-auto border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => setSettingsOpen((open) => !open)}
            aria-expanded={settingsOpen}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
          >
            <MoreHorizontal className="h-5 w-5" strokeWidth={1.8} />
            <span>{t("navigation.menu")}</span>
          </button>
          {settingsOpen && (
            <div className="absolute bottom-14 left-0 z-50 w-[208px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-lg">
              <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">{t("navigation.settings")}</p>
              <div className="grid grid-cols-2 gap-1 px-1 pb-1">
                {(["en", "ta"] as const).map((value) => (
                  <button key={value} type="button" onClick={() => changeLanguage(value)} aria-pressed={locale === value} className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                    {locale === value && <Check className="h-3.5 w-3.5 text-[var(--accent-green)]" />}
                    {value === "en" ? "English" : "தமிழ்"}
                  </button>
                ))}
              </div>
              <button type="button" onClick={changeTheme} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-sm hover:bg-[var(--surface-elevated)]">
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {theme === "dark" ? t("common.lightMode") : t("common.darkMode")}
              </button>
              <Link href={`/${locale}/settings`} onClick={() => setSettingsOpen(false)} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-[var(--surface-elevated)]">
                <Settings2 className="h-4 w-4" />
                {t("navigation.settings")}
              </Link>
              {currentUser && (currentUser.role === "admin" || currentUser.role === "super_admin") && (
                <Link href={`/${locale}/admin`} onClick={() => setSettingsOpen(false)} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-[var(--surface-elevated)]">
                  <ShieldCheck className="h-4 w-4" />
                  {locale === "ta" ? "நிர்வாகம்" : "Admin"}
                </Link>
              )}
              <Link href={`/${locale}/profile`} onClick={() => setSettingsOpen(false)} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-[var(--surface-elevated)]">
                <UserRound className="h-4 w-4" />
                {t("navigation.profile")}
              </Link>
            </div>
          )}
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--background)] px-3 lg:hidden">
        <Link href={`/${locale}`} className="flex min-h-11 items-center gap-2" aria-label="Arena home">
          <ArenaLogo className="h-8 w-8" />
          <span className="font-display text-lg font-bold tracking-tight">Arena</span>
        </Link>
        <div className="flex items-center gap-1">
          <Link href={`/${locale}/messages`} aria-label={locale === "ta" ? "செய்திகள்" : "Messages"} className="flex h-11 w-11 items-center justify-center text-[var(--foreground)]">
            <Send className="h-5 w-5" strokeWidth={1.8} />
          </Link>
          <Link href={`/${locale}/explore`} aria-label={t("common.search")} className="flex h-11 w-11 items-center justify-center text-[var(--foreground)]">
            <Search className="h-5 w-5" strokeWidth={1.8} />
          </Link>
          <Link href={`/${locale}/notifications`} aria-label={t("navigation.notifications")} className="flex h-11 w-11 items-center justify-center text-[var(--foreground)]">
            <Bell className="h-5 w-5" strokeWidth={1.8} />
          </Link>
          <button type="button" onClick={() => setSettingsOpen((open) => !open)} aria-label={t("navigation.settings")} aria-expanded={settingsOpen} className="flex h-11 w-11 items-center justify-center text-[var(--foreground)]">
            <MoreHorizontal className="h-5 w-5" strokeWidth={1.8} />
          </button>
        </div>
        {settingsOpen && (
          <div className="absolute right-3 top-12 z-50 w-52 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-lg">
            <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">{t("navigation.settings")}</p>
            <div className="grid grid-cols-2 gap-1 px-1 pb-1">
              {(["en", "ta"] as const).map((value) => (
                <button key={value} type="button" onClick={() => changeLanguage(value)} aria-pressed={locale === value} className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                  {locale === value && <Check className="h-3.5 w-3.5 text-[var(--accent-green)]" />}
                  {value === "en" ? "English" : "தமிழ்"}
                </button>
              ))}
            </div>
            <button type="button" onClick={changeTheme} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-sm hover:bg-[var(--surface-elevated)]">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? t("common.lightMode") : t("common.darkMode")}
            </button>
            <Link href={`/${locale}/settings`} onClick={() => setSettingsOpen(false)} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-[var(--surface-elevated)]">
              <Settings2 className="h-4 w-4" />
              {t("navigation.settings")}
            </Link>
            {currentUser && (currentUser.role === "admin" || currentUser.role === "super_admin") && (
              <Link href={`/${locale}/admin`} onClick={() => setSettingsOpen(false)} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-[var(--surface-elevated)]">
                <ShieldCheck className="h-4 w-4" />
                {locale === "ta" ? "நிர்வாகம்" : "Admin"}
              </Link>
            )}
          </div>
        )}
      </header>

      {isOffline && <div className="border-b border-[var(--border)] px-3 py-1 text-center text-xs text-[var(--muted)]">{t("common.offlineNotice")}</div>}

      <main className="w-full pb-[calc(env(safe-area-inset-bottom)+5.5rem)] pt-0 lg:ml-[240px] lg:w-[calc(100%-240px)] lg:pb-8 lg:pt-5">
        <div className="mx-auto w-full max-w-[470px]">{children}</div>
      </main>

      <nav className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-40 grid grid-cols-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-1 py-1 shadow-lg lg:hidden" aria-label="Primary navigation">
        {navItems.map((item) => renderNavLink(item, true))}
      </nav>
      <ToastContainer />
    </div>
  );
}
