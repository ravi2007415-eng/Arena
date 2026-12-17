"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Bookmark,
  Check,
  KeyRound,
  Languages,
  LogIn,
  LogOut,
  Shield,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { DEMO_USERS } from "@/lib/arena-seed";
import type { SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { validateAuthCredentials } from "@/lib/schemas";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";

type ProfileTab =
  | "overview"
  | "saved"
  | "followed"
  | "preferences"
  | "notifications"
  | "language"
  | "security";

export function ProfileClient() {
  const {
    locale,
    setLocale,
    t,
    theme,
    toggleTheme,
    currentUser,
    loginAsDemo,
    signUpDemoUser,
    logout,
    updateCurrentUser,
    deleteCurrentUserAccount,
    savedFixtureIds,
    followedTeamIds,
    teams,
    districts,
    notificationPrefs,
    updateNotificationPrefs,
    askConfirm,
    showToast,
  } = useArena();

  const [tab, setTab] = useState<ProfileTab>("overview");
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [editName, setEditName] = useState(
    currentUser ? pickLocalized(currentUser.name, locale) : ""
  );
  const [editPhone, setEditPhone] = useState(currentUser?.phone ?? "");

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === "forgot") {
      if (!email.includes("@")) {
        setErrors({ email: t("validation.invalidEmail") });
        return;
      }
      setErrors({});
      showToast({
        title: `Password reset link sent to ${email.trim()}`,
        variant: "success",
      });
      setAuthMode("signin");
      return;
    }

    const res = validateAuthCredentials(
      { email, password, name },
      authMode,
      locale
    );
    setErrors(res.errors);
    if (!res.valid) return;

    if (authMode === "signin") {
      const ok = loginAsDemo(email.trim());
      if (!ok) {
        signUpDemoUser({
          name: email.split("@")[0] || "Arena Member",
          email: email.trim(),
        });
      }
    } else {
      signUpDemoUser({ name, email, phone });
    }
    setPassword("");
  };

  const tabs: { id: ProfileTab; label: string }[] = [
    { id: "overview", label: t("fixtures.overview") },
    { id: "saved", label: `${t("navigation.saved")} (${savedFixtureIds.length})` },
    { id: "followed", label: `${t("navigation.teams")} (${followedTeamIds.length})` },
    { id: "preferences", label: t("navigation.settings") },
    { id: "notifications", label: t("navigation.notifications") },
    { id: "language", label: t("common.language") },
    { id: "security", label: "Security" },
  ];

  const followedTeams = teams.filter((tm) => followedTeamIds.includes(tm.id));

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1F5C42] text-base font-bold text-[#F4F1EA]">
            {currentUser?.avatarInitials ?? <User className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-xl font-bold">
              {currentUser ? pickLocalized(currentUser.name, locale) : t("navigation.login")}
            </h1>
            <p className="text-xs text-[var(--muted)]">
              {currentUser
                ? `${currentUser.email} • ${currentUser.role}`
                : t("common.demoBannerDesc")}
            </p>
          </div>
        </div>

        {currentUser && (
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3.5 text-xs font-semibold"
          >
            <LogOut className="h-4 w-4" />
            {t("navigation.logout")}
          </button>
        )}
      </section>

      {/* Quick Demo Login Switcher */}
      <section className="space-y-2.5 rounded-2xl border border-[#1F5C42]/50 bg-[#1F5C42]/12 p-4">
        <p className="text-xs font-bold text-[#2FB373]">
          {t("common.demoMode")} — Instant Role Sign-In
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {DEMO_USERS.filter((u) => ["viewer", "player", "organizer", "referee", "admin"].includes(u.role)).map((u) => {
            const active = currentUser?.id === u.id;
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => loginAsDemo(u.email)}
                className={`flex min-h-[52px] items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                  active
                    ? "border-[#2FB373] bg-[#1F5C42] text-[#F4F1EA]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[#2FB373]"
                }`}
              >
                <div>
                  <p className="font-bold uppercase">{u.role}</p>
                  <p className="opacity-80">{u.email}</p>
                </div>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sign In / Sign Up Form when signed out */}
      {!currentUser && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="mb-3 flex gap-2">
            {(["signin", "signup", "forgot"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setAuthMode(m);
                  setErrors({});
                }}
                className={`h-10 rounded-xl border px-3 text-xs font-semibold ${
                  authMode === m
                    ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                    : "border-[var(--border)] text-[var(--muted)]"
                }`}
              >
                {m === "signin" ? t("navigation.login") : m === "signup" ? "Sign Up" : "Forgot Password"}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authMode === "signup" && (
              <>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name / Club"
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
                />
                {errors.name && <p className="text-xs text-[#C8102E]">{errors.name}</p>}
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Mobile (+91)"
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
                />
              </>
            )}

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
            {errors.email && <p className="text-xs text-[#C8102E]">{errors.email}</p>}

            {authMode !== "forgot" && (
              <>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
                />
                {errors.password && <p className="text-xs text-[#C8102E]">{errors.password}</p>}
              </>
            )}

            <button
              type="submit"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#C8102E] px-5 text-sm font-bold text-[#F4F1EA]"
            >
              <LogIn className="h-4 w-4" />
              {authMode === "signin"
                ? t("navigation.login")
                : authMode === "signup"
                ? "Create Account"
                : "Send Reset Link"}
            </button>
          </form>
        </section>
      )}

      {/* Profile Tabs */}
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

      {tab === "overview" && currentUser && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateCurrentUser({
              name: { en: editName || currentUser.name.en, ta: editName || currentUser.name.ta },
              phone: editPhone || currentUser.phone,
            });
            showToast({ title: t("common.saved"), variant: "success" });
          }}
          className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <h2 className="text-sm font-bold">Profile Details</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={pickLocalized(currentUser.name, locale)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
            <input
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder={currentUser.phone}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            {t("common.save")}
          </button>
        </form>
      )}

      {tab === "saved" && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <Link
            href={`/${locale}/saved`}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            <Bookmark className="h-4 w-4" />
            {t("navigation.saved")} ({savedFixtureIds.length})
          </Link>
        </div>
      )}

      {tab === "followed" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {followedTeams.map((tm) => (
            <Link
              key={tm.id}
              href={`/${locale}/teams/${tm.id}`}
              className="flex items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-sm font-bold"
            >
              <Users className="h-4 w-4 text-[#2FB373]" />
              {pickLocalized(tm.name, locale)}
            </Link>
          ))}
        </div>
      )}

      {tab === "preferences" && currentUser && (
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div>
            <p className="mb-2 text-xs font-bold">Preferred Sports</p>
            <div className="flex flex-wrap gap-1.5">
              {SPORT_IDS.slice(0, 8).map((s) => {
                const active = currentUser.preferredSports.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      const next: SportId[] = active
                        ? currentUser.preferredSports.filter((item) => item !== s)
                        : [...currentUser.preferredSports, s];
                      updateCurrentUser({ preferredSports: next });
                    }}
                    className={`h-9 rounded-full border px-3 text-xs font-semibold ${
                      active
                        ? "border-[#2FB373] bg-[#2FB373]/20 text-[#2FB373]"
                        : "border-[var(--border)] text-[var(--muted)]"
                    }`}
                  >
                    {t(`sports.${s}`)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold">Preferred Districts</p>
            <div className="flex flex-wrap gap-1.5">
              {districts.slice(0, 10).map((d) => {
                const active = currentUser.preferredDistricts.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? currentUser.preferredDistricts.filter((item) => item !== d.id)
                        : [...currentUser.preferredDistricts, d.id];
                      updateCurrentUser({ preferredDistricts: next });
                    }}
                    className={`h-9 rounded-full border px-3 text-xs font-semibold ${
                      active
                        ? "border-[#2FB373] bg-[#2FB373]/20 text-[#2FB373]"
                        : "border-[var(--border)] text-[var(--muted)]"
                    }`}
                  >
                    {pickLocalized(d.name, locale)}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] px-3.5 text-xs font-semibold"
          >
            Theme: {theme}
          </button>
        </div>
      )}

      {tab === "notifications" && (
        <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold">
            <Bell className="h-4 w-4 text-[#2FB373]" />
            {t("notifications.preferences")}
          </div>
          {(["matchReminders", "liveScoreAlerts", "followedTeams"] as const).map((k) => (
            <label key={k} className="flex min-h-[44px] items-center justify-between text-xs">
              <span>{k}</span>
              <input
                type="checkbox"
                checked={notificationPrefs[k]}
                onChange={(e) => updateNotificationPrefs({ [k]: e.target.checked })}
                className="h-4 w-4 accent-[#1F5C42]"
              />
            </label>
          ))}
        </div>
      )}

      {tab === "language" && (
        <div className="flex gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <Languages className="h-5 w-5 text-[#2FB373]" />
          <button
            type="button"
            onClick={() => setLocale("en")}
            className={`h-10 rounded-xl border px-4 text-xs font-semibold ${
              locale === "en" ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]" : "border-[var(--border)]"
            }`}
          >
            {t("common.english")}
          </button>
          <button
            type="button"
            onClick={() => setLocale("ta")}
            className={`h-10 rounded-xl border px-4 text-xs font-semibold ${
              locale === "ta" ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]" : "border-[var(--border)]"
            }`}
          >
            {t("common.tamil")}
          </button>
        </div>
      )}

      {tab === "security" && (
        <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Shield className="h-4 w-4 text-[#2FB373]" />
            Account &amp; Privacy Security
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/delete-account"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3.5 text-xs font-semibold"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Web Account Deletion Link
            </Link>
            {currentUser && (
              <button
                type="button"
                onClick={() =>
                  askConfirm({
                    title: t("navigation.deleteAccount"),
                    description: t("admin.deleteConfirmDesc"),
                    destructive: true,
                    onConfirm: deleteCurrentUserAccount,
                  })
                }
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#C8102E] px-4 text-xs font-semibold text-[#F4F1EA]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("navigation.deleteAccount")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
