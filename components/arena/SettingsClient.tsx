"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Bell, Check, KeyRound, LogOut, MessageCircle, ShieldAlert, UserRound } from "lucide-react";
import { useArena } from "../ArenaProvider";
import { disablePush, enablePush, pushIsSubscribed, pushSupported } from "./push-client";

type MessagePermission = "everyone" | "followers" | "nobody";
type PushState = "loading" | "unsupported" | "off" | "on" | "denied" | "busy";

interface Settings {
  allowMessages: MessagePermission;
  notifyLikes: boolean;
  notifyComments: boolean;
  notifyFollows: boolean;
  notifyMentions: boolean;
  notifySports: boolean;
}

const MESSAGE_OPTIONS: { value: MessagePermission; en: string; ta: string }[] = [
  { value: "everyone", en: "Everyone", ta: "எல்லாரும்" },
  { value: "followers", en: "Followers", ta: "பின்தொடர்பவர்கள்" },
  { value: "nobody", en: "Nobody", ta: "யாரும் இல்லை" },
];

const TAMIL_PUSH_ERRORS: Record<string, string> = {
  "Push notifications are not configured on this server yet.": "இந்த சேவையகத்தில் புஷ் அறிவிப்புகள் இன்னும் அமைக்கப்படவில்லை.",
  "Notifications are blocked in your browser settings.": "உங்கள் உலாவி அமைப்புகளில் அறிவிப்புகள் தடுக்கப்பட்டுள்ளன.",
  "Notification permission was not granted.": "அறிவிப்பு அனுமதி வழங்கப்படவில்லை.",
  "Could not save the push subscription.": "புஷ் சந்தாவைச் சேமிக்க முடியவில்லை.",
  "Could not turn off push notifications.": "புஷ் அறிவிப்புகளை அணைக்க முடியவில்லை.",
};

const TAMIL_PASSWORD_ERRORS: Record<string, string> = {
  "Current password is incorrect.": "தற்போதைய கடவுச்சொல் தவறானது.",
  "New passwords do not match.": "புதிய கடவுச்சொற்கள் பொருந்தவில்லை.",
  "Current password and a new password (at least 8 characters) are required.": "தற்போதைய கடவுச்சொல் மற்றும் புதிய கடவுச்சொல் (குறைந்தது 8 எழுத்துகள்) தேவை.",
  "Sign in to change your password.": "கடவுச்சொல்லை மாற்ற உள்நுழையவும்.",
  "Profile not found.": "சுயவிவரம் கிடைக்கவில்லை.",
};

/** API errors are English-only, so map known messages before showing them in the Tamil UI. */
function localizedError(message: string, ta: boolean, tamil: Record<string, string>, fallback: string) {
  if (!message) return fallback;
  return ta ? (tamil[message] ?? fallback) : message;
}

export function SettingsClient() {
  const { locale, t, logout, showToast, theme, toggleTheme } = useArena();
  const ta = locale === "ta";
  const [settings, setSettings] = useState<Settings | null>(null);
  const [account, setAccount] = useState<{ email: string; displayName: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [pushState, setPushState] = useState<PushState>("loading");
  const [pushConfigured, setPushConfigured] = useState(true);

  useEffect(() => {
    let active = true;
    void fetch("/api/settings", { cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 401) {
          setNeedsSignIn(true);
          return;
        }
        if (!response.ok) throw new Error("Unable to load settings");
        const payload = (await response.json()) as {
          settings?: Settings;
          account?: { email: string; displayName: string };
        };
        if (!active) return;
        if (payload.settings) setSettings(payload.settings);
        if (payload.account) setAccount(payload.account);
      })
      .catch(() => undefined)
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!pushSupported()) {
        if (active) setPushState("unsupported");
        return;
      }
      try {
        const response = await fetch("/api/activity", { cache: "no-store" });
        const payload = (await response.json().catch(() => null)) as { key?: string | null } | null;
        if (!active) return;
        if (!response.ok || !payload?.key) {
          setPushConfigured(false);
          setPushState("off");
          return;
        }
        if (Notification.permission === "denied") {
          setPushState("denied");
          return;
        }
        setPushState((await pushIsSubscribed()) ? "on" : "off");
      } catch {
        if (active) setPushState("off");
      }
    })();
    return () => { active = false; };
  }, []);

  const togglePush = async () => {
    if (pushState === "busy" || pushState === "loading") return;
    const wasOn = pushState === "on";
    setPushState("busy");
    try {
      if (wasOn) {
        await disablePush();
        setPushState("off");
        showToast({ title: ta ? "புஷ் அறிவிப்புகள் அணைக்கப்பட்டன." : "Push notifications turned off.", variant: "info" });
      } else {
        await enablePush(locale === "ta" ? "ta" : "en");
        setPushState("on");
        showToast({ title: ta ? "புஷ் அறிவிப்புகள் இயக்கப்பட்டன." : "Push notifications turned on.", variant: "success" });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (typeof Notification !== "undefined" && Notification.permission === "denied") setPushState("denied");
      else setPushState(wasOn ? "on" : (await pushIsSubscribed()) ? "on" : "off");
      showToast({ title: localizedError(message, ta, TAMIL_PUSH_ERRORS, t("common.tryAgain")), variant: "error" });
    }
  };

  const updateSetting = async (patch: Partial<Settings>, key: string) => {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, ...patch });
    setSavingKey(key);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; settings?: Settings }
        | null;
      if (!response.ok || !payload?.ok || !payload.settings) {
        throw new Error(payload?.error ?? "save failed");
      }
      setSettings(payload.settings);
    } catch {
      setSettings(previous);
      showToast({ title: t("common.tryAgain"), variant: "error" });
    } finally {
      setSavingKey(null);
    }
  };

  const handlePasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setChangingPassword(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        showToast({
          title: localizedError(payload?.error ?? "", ta, TAMIL_PASSWORD_ERRORS, t("common.tryAgain")),
          variant: "error",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast({ title: ta ? "கடவுச்சொல் மாற்றப்பட்டது." : "Password updated.", variant: "success" });
    } catch {
      showToast({ title: t("common.tryAgain"), variant: "error" });
    } finally {
      setChangingPassword(false);
    }
  };

  const renderToggle = (key: Exclude<keyof Settings, "allowMessages">, label: string) => {
    const value = settings?.[key] ?? true;
    return (
      <div className="flex items-center justify-between gap-3 py-2.5">
        <span className="text-sm">{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={value}
          aria-label={label}
          disabled={savingKey !== null}
          onClick={() => void updateSetting({ [key]: !value }, key)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${value ? "bg-action" : "bg-line"} disabled:opacity-60`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${value ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </div>
    );
  };

  if (loading) {
    return (
      <section className="px-4 py-6 sm:px-0" aria-label={ta ? "ஏற்றுகிறது" : "Loading"}>
        <div className="h-6 w-32 animate-pulse rounded bg-[var(--surface-elevated)]" />
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-20 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
          ))}
        </div>
      </section>
    );
  }

  if (needsSignIn) {
    return (
      <section className="flex min-h-[50vh] flex-col items-center justify-center px-5 text-center">
        <UserRound className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
        <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
          {ta ? "அமைப்புகளைப் பார்க்க உள்நுழையவும்." : "Sign in to see your settings."}
        </p>
        <Link href={`/${locale}/profile`} className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-action px-4 text-sm font-semibold text-white">
          {ta ? "உள்நுழை" : "Sign in"}
        </Link>
      </section>
    );
  }

  if (!settings || !account) {
    return <section className="px-4 py-12 text-center">
      <p role="alert" className="mb-3 text-sm text-muted">
        {ta ? "அமைப்புகளை ஏற்ற முடியவில்லை." : "Could not load your settings."}
      </p>
      <button className="arena-btn" onClick={() => window.location.reload()}>{t("common.tryAgain")}</button>
    </section>;
  }

  return (
    <section className="px-4 py-6 sm:px-0" aria-labelledby="settings-title">
      <h1 id="settings-title" className="text-xl font-semibold">{ta ? "அமைப்புகள்" : "Settings"}</h1>

      <div className="mt-5 space-y-4">
        <button role="switch" aria-checked={theme === "dark"} onClick={toggleTheme} className="flex w-full items-center justify-between rounded-xl border border-line p-4 text-sm font-bold">
          {t("common.darkMode")}
          <span className={`relative h-6 w-11 rounded-full ${theme === "dark" ? "bg-action" : "bg-muted"}`}>
            <span className={`absolute top-0.5 size-5 rounded-full bg-white ${theme === "dark" ? "right-0.5" : "left-0.5"}`} />
          </span>
        </button>
        <div className="rounded-xl border border-[var(--border)] p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <UserRound className="h-4 w-4" />
            {ta ? "கணக்கு" : "Account"}
          </h2>
          <p className="mt-3 wrap-anywhere text-sm font-semibold">{account?.displayName ?? ""}</p>
          <p className="truncate text-xs text-[var(--muted)]">{account?.email ?? ""}</p>

          <form onSubmit={handlePasswordChange} className="mt-4 space-y-3 border-t border-[var(--border)] pt-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              <KeyRound className="h-3.5 w-3.5" />
              {ta ? "கடவுச்சொல்லை மாற்று" : "Change password"}
            </p>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              placeholder={ta ? "தற்போதைய கடவுச்சொல்" : "Current password"}
              className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder={ta ? "புதிய கடவுச்சொல் (8+)" : "New password (8+)"}
              className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder={ta ? "மீண்டும் உள்ளிடவும்" : "Confirm new password"}
              className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
            <button type="submit" disabled={changingPassword} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-white disabled:opacity-60">
              <Check className="h-4 w-4" />
              {changingPassword ? (ta ? "மாற்றுகிறது…" : "Updating…") : (ta ? "கடவுச்சொல்லை மாற்று" : "Update password")}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-[var(--border)] p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <MessageCircle className="h-4 w-4" />
            {ta ? "தனியுரிமை" : "Privacy"}
          </h2>
          <p className="mt-3 text-sm">{ta ? "யார் எனக்கு செய்தி அனுப்பலாம்?" : "Who can message you?"}</p>
          <div className="mt-2 space-y-1">
            {MESSAGE_OPTIONS.map((option) => (
              <label key={option.value} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-1 text-sm">
                <input
                  type="radio"
                  name="allowMessages"
                  checked={settings?.allowMessages === option.value}
                  disabled={savingKey === "allowMessages"}
                  onChange={() => void updateSetting({ allowMessages: option.value }, "allowMessages")}
                  className="size-4 accent-action"
                />
                {ta ? option.ta : option.en}
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Bell className="h-4 w-4" />
            {ta ? "அறிவிப்புகள்" : "Notifications"}
          </h2>
          <div className="mt-2 divide-y divide-[var(--border)]">
            {renderToggle("notifyLikes", ta ? "லைக்குகள்" : "Likes")}
            {renderToggle("notifyComments", ta ? "கமெண்ட்கள்" : "Comments")}
            {renderToggle("notifyFollows", ta ? "புதிய பின்தொடர்பவர்கள்" : "New followers")}
            {renderToggle("notifyMentions", ta ? "உங்களைக் குறிப்பிடும் பதிவுகள்" : "Mentions")}
            {renderToggle("notifySports", ta ? "அணி மற்றும் போட்டி அறிவிப்புகள்" : "Team and match updates")}
          </div>
          <div className="mt-3 border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{ta ? "உலாவி புஷ் அறிவிப்புகள்" : "Browser push notifications"}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {pushState === "loading"
                    ? "…"
                    : pushState === "unsupported"
                      ? (ta ? "இந்த உலாவி புஷ் அறிவிப்புகளை ஆதரிக்கவில்லை." : "This browser does not support push notifications.")
                      : !pushConfigured
                        ? (ta ? "இந்த சேவையகத்தில் புஷ் அறிவிப்புகள் இன்னும் அமைக்கப்படவில்லை." : "Push notifications are not configured on this server yet.")
                        : pushState === "denied"
                          ? (ta ? "அறிவிப்புகள் தடுக்கப்பட்டுள்ளன. உலாவி தள அமைப்புகளில் அனுமதிக்கவும்." : "Notifications are blocked. Allow them in your browser site settings.")
                          : pushState === "on"
                            ? (ta ? "செய்திகள் மற்றும் அறிவிப்புகளுக்கு இந்தச் சாதனத்தில் புஷ் இயக்கப்பட்டுள்ளது." : "Push is on for this device for messages and activity.")
                            : (ta ? "Arena மூடப்பட்டிருக்கும்போது கூட செய்திகள் மற்றும் புதிய செயல்பாடுகளுக்கு அறிவிப்பு பெறுங்கள்." : "Get notified about new messages and activity even when Arena is closed.")}
                </p>
              </div>
              {pushConfigured && (pushState === "on" || pushState === "off" || pushState === "busy") && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={pushState === "on"}
                  aria-label={ta ? "உலாவி புஷ் அறிவிப்புகள்" : "Browser push notifications"}
                  disabled={pushState === "busy"}
                  onClick={() => void togglePush()}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${pushState === "on" ? "bg-action" : "bg-line"} disabled:opacity-60`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${pushState === "on" ? "left-[22px]" : "left-0.5"}`} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-danger">
            <ShieldAlert className="h-4 w-4" />
            {ta ? "கணக்கு நடவடிக்கைகள்" : "Account actions"}
          </h2>
          <div className="mt-3 flex flex-col gap-2">
            <Link href="/contact" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
              {ta ? "உதவி மையம்" : "Contact support"}
            </Link>
            <Link href="/delete-account" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
              {ta ? "கணக்கை நீக்கு" : "Delete account"}
            </Link>
            <button type="button" onClick={logout} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
              <LogOut className="h-4 w-4" />
              {ta ? "வெளியேறு" : "Sign out"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
