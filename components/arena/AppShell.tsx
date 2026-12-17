"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Home,
  Languages,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Navigation,
  PlusSquare,
  Radio,
  RotateCcw,
  Search,
  Shield,
  Sun,
  Trophy,
  User,
  UserCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { DEMO_USERS } from "@/lib/arena-seed";
import type { Locale } from "@/lib/arena-types";
import { localizePath, pickLocalized, stripLocalePrefix } from "@/lib/i18n";
import { canAccessAdmin, canAccessOrganizer, canAccessReferee } from "@/lib/rbac";
import { useArena } from "../ArenaProvider";
import { ArenaLogo } from "./ArenaLogo";
import { ConfirmModal } from "./ConfirmModal";
import { PostComposerModal } from "./PostComposerModal";
import { ToastContainer } from "./ToastContainer";

function PathSync({ onChange }: { onChange: (path: string) => void }) {
  const p = usePathname();
  useEffect(() => {
    if (p) onChange(p);
  }, [p, onChange]);
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    locale,
    setLocale,
    t,
    theme,
    toggleTheme,
    demoMode,
    resetDemoData,
    currentUser,
    loginAsDemo,
    logout,
    unreadNotificationCount,
    fixtures,
    districts,
    manualDistrict,
    setManualDistrict,
    requestLocation,
    composerOpen,
    setComposerOpen,
    askConfirm,
    isOffline,
  } = useArena();

  const [pathname, setPathname] = useState(`/${locale}`);
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");

  const strippedPath = stripLocalePrefix(pathname);
  const liveMatchCount = fixtures.filter(
    (f) => f.approved && (f.status === "live" || f.status === "break")
  ).length;

  const switchLanguage = (nextLocale: Locale) => {
    setLocale(nextLocale);
    document.documentElement.lang = nextLocale;
    try {
      document.cookie = `arena_locale=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore
    }
    const targetPath = localizePath(pathname, nextLocale);
    const qs =
      typeof window !== "undefined" ? window.location.search.replace(/^\?/, "") : "";
    router.push(qs ? `${targetPath}?${qs}` : targetPath);
  };

  const handleThemeToggle = () => {
    toggleTheme();
    const nextDark = theme !== "dark";
    try {
      localStorage.setItem("arena_theme_v1", nextDark ? "dark" : "light");
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", nextDark ? "#17191B" : "#F4F1EA");
    } catch {
      // Ignore
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    const target = q
      ? `/${locale}/fixtures?q=${encodeURIComponent(q)}`
      : `/${locale}/fixtures`;
    setMobileMenuOpen(false);
    router.push(target);
  };

  const handleResetDemo = () => {
    askConfirm({
      title: t("common.resetDemoConfirmTitle"),
      description: t("common.resetDemoConfirmDesc"),
      confirmLabel: t("common.resetDemoData"),
      destructive: true,
      onConfirm: () => {
        resetDemoData(false);
        setSearchInput("");
      },
    });
  };

  type NavItem = {
    href: string;
    match: string;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  };

  const mainNavItems: NavItem[] = [
    { href: `/${locale}`, match: "/", label: t("navigation.home"), icon: Home },
    { href: `/${locale}/explore`, match: "/explore", label: t("navigation.explore"), icon: Compass },
    { href: `/${locale}/nearby`, match: "/nearby", label: t("navigation.nearby"), icon: Navigation },
    { href: `/${locale}/live`, match: "/live", label: t("navigation.live"), icon: Radio, badge: liveMatchCount },
    { href: `/${locale}/fixtures`, match: "/fixtures", label: t("navigation.matches"), icon: Calendar },
    { href: `/${locale}/tournaments`, match: "/tournaments", label: t("navigation.tournaments"), icon: Trophy },
    { href: `/${locale}/teams`, match: "/teams", label: t("navigation.teams"), icon: Users },
    { href: `/${locale}/players`, match: "/players", label: t("navigation.players"), icon: UserCheck },
    { href: `/${locale}/saved`, match: "/saved", label: t("navigation.saved"), icon: Bookmark },
    {
      href: `/${locale}/notifications`,
      match: "/notifications",
      label: t("navigation.notifications"),
      icon: Bell,
      badge: unreadNotificationCount,
    },
    { href: `/${locale}/profile`, match: "/profile", label: t("navigation.profile"), icon: User },
  ];

  const roleNavItems: NavItem[] = [
    { href: `/${locale}/dashboard`, match: "/dashboard", label: t("navigation.dashboard"), icon: LayoutDashboard },
    ...(canAccessOrganizer(currentUser?.role)
      ? [{ href: `/${locale}/organizer`, match: "/organizer", label: t("navigation.organizer"), icon: Wrench }]
      : []),
    ...(canAccessReferee(currentUser?.role)
      ? [{ href: `/${locale}/referee`, match: "/referee", label: t("navigation.referee"), icon: ClipboardCheck }]
      : []),
    ...(canAccessAdmin(currentUser?.role)
      ? [{ href: `/${locale}/admin`, match: "/admin", label: t("navigation.admin"), icon: Shield }]
      : []),
  ];

  const isActive = (match: string) => {
    if (match === "/") {
      return strippedPath === "/" || strippedPath === "/home";
    }
    return strippedPath === match || strippedPath.startsWith(`${match}/`);
  };

  type MobileTab = {
    href?: string;
    match: string;
    label: string;
    icon: typeof Home;
    badge?: number;
    isComposer?: boolean;
  };

  const mobileTabs: MobileTab[] = [
    { href: `/${locale}`, match: "/", label: t("navigation.home"), icon: Home },
    { href: `/${locale}/explore`, match: "/explore", label: t("navigation.explore"), icon: Compass },
    { match: "/post", label: t("navigation.post"), icon: PlusSquare, isComposer: true },
    { href: `/${locale}/live`, match: "/live", label: t("navigation.live"), icon: Radio, badge: liveMatchCount },
    { href: `/${locale}/profile`, match: "/profile", label: t("navigation.profile"), icon: User },
  ];

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--background)] text-[var(--foreground)]">
      <Suspense fallback={null}>
        <PathSync onChange={setPathname} />
      </Suspense>
      {/* Offline Banner */}
      {isOffline && (
        <div className="bg-[#C8102E] px-3 py-1.5 text-center text-xs font-semibold text-[#F4F1EA]">
          {t("common.offlineNotice")}
        </div>
      )}

      {/* Demo Workspace Banner */}
      {demoMode && (
        <div className="border-b border-[#1F5C42]/40 bg-[#1F5C42]/18 px-3 py-2 text-xs">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-full bg-[#1F5C42] px-2.5 py-0.5 text-[11px] font-bold text-[#F4F1EA]">
                {t("common.demoMode")}
              </span>
              <span className="truncate text-[var(--foreground)]">
                {t("common.demoBannerDesc")}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="demo-role-switcher">
                Switch demo role
              </label>
              <select
                id="demo-role-switcher"
                value={currentUser?.role ?? ""}
                onChange={(e) => {
                  if (e.target.value) loginAsDemo(e.target.value);
                }}
                className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)]"
              >
                {DEMO_USERS.filter((u) => ["viewer", "player", "organizer", "referee", "admin"].includes(u.role)).map((u) => (
                  <option key={u.id} value={u.role}>
                    {u.role.toUpperCase()} ({u.email})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#C8102E]/60 bg-[#C8102E]/15 px-2.5 text-xs font-semibold text-[var(--accent-crimson-text)] hover:bg-[#C8102E] hover:text-[#F4F1EA]"
              >
                <RotateCcw className="h-3 w-3" />
                {t("common.resetDemoData")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--background)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-5">
          {/* Left: Hamburger + Brand Logo */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={t("navigation.menu")}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link
              href={`/${locale}`}
              className="flex items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-[#2FB373]"
            >
              <ArenaLogo className="h-9 w-9 shrink-0" />
              <div className="leading-tight">
                <span className="block text-base font-bold tracking-tight text-[var(--foreground)]">
                  {t("common.appName")}
                </span>
                <span className="hidden text-[11px] text-[var(--muted)] sm:block">
                  {t("common.tagline")}
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Location Selector + Global Search */}
          <div className="hidden max-w-xl flex-1 items-center gap-2 md:flex">
            <div className="relative shrink-0">
              <MapPin className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#2FB373]" />
              <select
                aria-label={t("social.locationLabel")}
                value={manualDistrict ?? ""}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__gps__") {
                    requestLocation();
                  } else {
                    setManualDistrict(val || null);
                  }
                }}
                className="h-10 max-w-[165px] rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-7 pr-2 text-xs font-semibold text-[var(--foreground)] outline-none transition focus:border-[#2FB373]"
              >
                <option value="">{t("social.allTamilNadu")}</option>
                <option value="__gps__">⌖ {t("social.useCurrentLocation")}</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {pickLocalized(d.name, locale)}
                  </option>
                ))}
              </select>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-1 items-center"
            >
              <div className="relative w-full">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t("common.searchPlaceholder")}
                  aria-label={t("common.search")}
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[#2FB373]"
                />
              </div>
            </form>
          </div>

          {/* Right Controls: Language, Theme, Notifications, Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Language Switcher (English / தமிழ்) */}
            <div
              className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs"
              role="group"
              aria-label={t("common.language")}
            >
              <Languages className="ml-1.5 hidden h-3.5 w-3.5 text-[var(--muted)] sm:block" />
              <button
                type="button"
                onClick={() => switchLanguage("en")}
                aria-pressed={locale === "en"}
                className={`h-8 rounded-lg px-2 font-semibold transition ${
                  locale === "en"
                    ? "bg-[#1F5C42] text-[#F4F1EA]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => switchLanguage("ta")}
                aria-pressed={locale === "ta"}
                className={`h-8 rounded-lg px-2 font-semibold transition ${
                  locale === "ta"
                    ? "bg-[#1F5C42] text-[#F4F1EA]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                தமிழ்
              </button>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label={theme === "dark" ? t("common.lightMode") : t("common.darkMode")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[#2FB373]"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications Bell */}
            <Link
              href={`/${locale}/notifications`}
              aria-label={t("navigation.notifications")}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[#2FB373]"
            >
              <Bell className="h-4 w-4" />
              {unreadNotificationCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C8102E] px-1 text-[10px] font-bold text-[#F4F1EA]">
                  {unreadNotificationCount}
                </span>
              )}
            </Link>

            {/* User Avatar Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-label={t("navigation.profile")}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-semibold text-[var(--foreground)] hover:border-[#2FB373]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1F5C42] text-[11px] font-bold text-[#F4F1EA]">
                  {currentUser?.avatarInitials ?? "GU"}
                </span>
                <span className="hidden max-w-[90px] truncate sm:inline">
                  {currentUser ? pickLocalized(currentUser.name, locale) : t("navigation.login")}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 text-sm shadow-xl">
                  {currentUser ? (
                    <>
                      <div className="border-b border-[var(--border)] px-2.5 py-2">
                        <p className="truncate font-bold text-[var(--foreground)]">
                          {pickLocalized(currentUser.name, locale)}
                        </p>
                        <p className="truncate text-xs text-[var(--muted)]">
                          {currentUser.email} • {currentUser.role}
                        </p>
                      </div>
                      <div className="space-y-1 py-1.5">
                        <Link
                          href={`/${locale}/profile`}
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex min-h-[40px] items-center gap-2 rounded-xl px-2.5 text-xs font-medium hover:bg-[var(--surface-elevated)]"
                        >
                          <User className="h-4 w-4" />
                          {t("navigation.profile")}
                        </Link>
                        {roleNavItems.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex min-h-[40px] items-center gap-2 rounded-xl px-2.5 text-xs font-medium hover:bg-[var(--surface-elevated)]"
                          >
                            <item.icon className="h-4 w-4" />
                            {item.label}
                          </Link>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            setProfileMenuOpen(false);
                          }}
                          className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2.5 text-xs font-medium text-[var(--accent-crimson-text)] hover:bg-[#C8102E]/10"
                        >
                          <LogOut className="h-4 w-4" />
                          {t("navigation.logout")}
                        </button>
                      </div>
                    </>
                  ) : (
                    <Link
                      href={`/${locale}/login`}
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-xs font-bold text-[#2FB373] hover:bg-[var(--surface-elevated)]"
                    >
                      <LogIn className="h-4 w-4" />
                      {t("navigation.login")}
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[var(--border)] bg-[var(--surface)] px-3 py-3 lg:hidden">
            <form onSubmit={handleSearchSubmit} className="mb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t("common.searchPlaceholder")}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-sm"
                />
              </div>
            </form>

            <nav className="grid grid-cols-2 gap-1.5" aria-label="Mobile drawer navigation">
              {[...mainNavItems, ...roleNavItems].map((item) => {
                const active = isActive(item.match);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 text-xs font-semibold ${
                      active
                        ? "bg-[#1F5C42] text-[#F4F1EA]"
                        : "border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="rounded-full bg-[#C8102E] px-1.5 py-0.5 text-[10px] font-bold text-[#F4F1EA]">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Main Body Layout: Desktop Left Sidebar + Content */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-3 py-4 sm:px-5">
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-20 space-y-4">
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-3 text-sm font-bold text-[#F4F1EA] shadow-sm transition hover:bg-[#a60d26]"
            >
              <PlusSquare className="h-4 w-4" />
              <span>+ {t("social.postSportsUpdate")}</span>
            </button>

            <nav className="space-y-1" aria-label="Primary navigation">
              {mainNavItems.map((item) => {
                const active = isActive(item.match);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 text-sm font-medium transition ${
                      active
                        ? "bg-[#1F5C42] font-semibold text-[#F4F1EA]"
                        : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="rounded-full bg-[#C8102E] px-2 py-0.5 text-[11px] font-bold text-[#F4F1EA]">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {roleNavItems.length > 0 && (
              <div className="border-t border-[var(--border)] pt-3">
                <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Workspace
                </p>
                <nav className="space-y-1" aria-label="Role workspaces">
                  {roleNavItems.map((item) => {
                    const active = isActive(item.match);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition ${
                          active
                            ? "bg-[#C8102E] font-semibold text-[#F4F1EA]"
                            : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
                        }`}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>
            )}
          </div>
        </aside>

        <main className="min-w-0 flex-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10">
          {children}

          <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
            <span>© 2026 Arena • Tamil Nadu Sports Platform</span>
            <div className="flex flex-wrap gap-4">
              <Link href="/about" className="hover:underline">
                {t("navigation.about")}
              </Link>
              <Link href="/contact" className="hover:underline">
                {t("navigation.contact")}
              </Link>
              <Link href="/privacy" className="hover:underline">
                {t("navigation.privacy")}
              </Link>
              <Link href="/terms" className="hover:underline">
                {t("navigation.terms")}
              </Link>
              <Link href="/delete-account" className="hover:underline">
                {t("navigation.deleteAccount")}
              </Link>
            </div>
          </footer>
        </main>
      </div>

      {/* Floating Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-3 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center justify-around rounded-full border border-[var(--border)] bg-[var(--surface)]/92 px-2 py-1.5 backdrop-blur-md lg:hidden"
      >
        {mobileTabs.map((item) => {
          if (item.isComposer) {
            return (
              <button
                key={item.match}
                type="button"
                onClick={() => setComposerOpen(true)}
                aria-label={t("social.postSportsUpdate")}
                className="flex min-h-[44px] min-w-[54px] flex-col items-center justify-center rounded-full bg-[#C8102E] px-3 text-[11px] font-bold text-[#F4F1EA] shadow-sm transition hover:bg-[#a60d26]"
              >
                <item.icon className="h-4.5 w-4.5" />
                <span className="mt-0.5 max-w-[64px] truncate">{item.label}</span>
              </button>
            );
          }
          const active = isActive(item.match);
          return (
            <Link
              key={item.href ?? item.match}
              href={item.href ?? `/${locale}`}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[44px] min-w-[54px] flex-col items-center justify-center rounded-full px-2 text-[11px] font-medium transition ${
                active ? "text-[#2FB373]" : "text-[var(--muted)]"
              }`}
            >
              <item.icon className="h-4.5 w-4.5" />
              <span className="mt-0.5 max-w-[64px] truncate">{item.label}</span>
              {typeof item.badge === "number" && item.badge > 0 && (
                <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-[#C8102E] animate-live-dot" />
              )}
            </Link>
          );
        })}
      </nav>

      {composerOpen && <PostComposerModal />}
      <ToastContainer />
      <ConfirmModal />
    </div>
  );
}
