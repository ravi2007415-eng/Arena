"use client";

import { useState } from "react";
import { LogOut, UserRound } from "lucide-react";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";

export function ProfileClient() {
  const { locale, currentUser, logout } = useArena();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const ta = locale === "ta";

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const endpoint = mode === "signin" ? "/api/auth/login" : "/api/auth/register";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "signin"
          ? { email, password }
          : { displayName, email, password, accountType: "organizer" }),
      });
      const result = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setError(result.error ?? (ta ? "உள்நுழைய முடியவில்லை." : "Could not sign in."));
        return;
      }
      const returnPath = new URLSearchParams(window.location.search).get("next");
      window.location.assign(returnPath?.startsWith("/") && !returnPath.startsWith("//") ? returnPath : window.location.pathname);
    } catch {
      setError(ta ? "இணைப்பு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்." : "Connection failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (currentUser) {
    return (
      <section className="px-4 py-8 sm:px-0" aria-labelledby="profile-title">
        <h1 id="profile-title" className="text-xl font-semibold">{ta ? "சுயவிவரம்" : "Profile"}</h1>
        <div className="mt-6 flex items-center gap-4 border-b border-[var(--border)] pb-6">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#1F5C42] text-lg font-semibold text-[#F4F1EA]">
            {currentUser.avatarInitials || <UserRound className="h-7 w-7" />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{pickLocalized(currentUser.name, locale)}</p>
            <p className="truncate text-sm text-[var(--muted)]">{currentUser.email}</p>
            <p className="mt-1 text-xs capitalize text-[var(--muted)]">{currentUser.role.replaceAll("_", " ")}</p>
          </div>
        </div>
        <button type="button" onClick={logout} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
          <LogOut className="h-4 w-4" />
          {ta ? "வெளியேறு" : "Sign out"}
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-sm px-4 py-8 sm:px-0" aria-labelledby="profile-title">
      <h1 id="profile-title" className="text-xl font-semibold">{ta ? "Arena-வில் இணைக" : "Welcome to Arena"}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {ta ? "உங்கள் கணக்கில் உள்நுழையவும் அல்லது அமைப்பாளர் கணக்கை உருவாக்கவும்." : "Sign in to your account or create an organizer account."}
      </p>

      <div className="mt-6 grid grid-cols-2 border-b border-[var(--border)]">
        {(["signin", "signup"] as const).map((item) => (
          <button key={item} type="button" onClick={() => { setMode(item); setError(""); }} className={`min-h-11 border-b-2 text-sm font-semibold ${mode === item ? "border-[#1F5C42] text-[var(--foreground)]" : "border-transparent text-[var(--muted)]"}`}>
            {item === "signin" ? (ta ? "உள்நுழை" : "Sign in") : (ta ? "கணக்கை உருவாக்கு" : "Create account")}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode === "signup" && (
          <>
            <label className="block text-sm font-medium">
              {ta ? "பெயர்" : "Name"}
              <input required autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </label>
          </>
        )}
        <label className="block text-sm font-medium">
          {ta ? "மின்னஞ்சல்" : "Email"}
          <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
        </label>
        <label className="block text-sm font-medium">
          {ta ? "கடவுச்சொல்" : "Password"}
          <input required type="password" minLength={6} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
        </label>
        {error && <p role="alert" className="text-sm text-[#C8102E]">{error}</p>}
        <button disabled={submitting} type="submit" className="min-h-11 w-full rounded-lg bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA] disabled:opacity-60">
          {submitting ? (ta ? "செயலாக்கப்படுகிறது…" : "Working…") : mode === "signin" ? (ta ? "உள்நுழை" : "Sign in") : (ta ? "கணக்கை உருவாக்கு" : "Create account")}
        </button>
      </form>
    </section>
  );
}
