"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
import { useArena } from "@/components/ArenaProvider";

export default function DeleteAccountPage() {
  const { locale, setLocale, currentUser, deleteCurrentUserAccount, showToast } = useArena();
  const ta = locale === "ta";
  const tr = (en: string, tamil: string) => (ta ? tamil : en);

  // This page lives outside /[locale]; remember the language the visitor was using.
  useEffect(() => {
    const match = document.cookie.match(/(?:^|;\s*)arena_locale=(ta|en)/);
    if (match && match[1] !== locale) setLocale(match[1] as "en" | "ta", true);
  }, [locale, setLocale]);

  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (confirmation !== "DELETE") {
      setError(tr("Type DELETE exactly to confirm.", "உறுதிப்படுத்த சரியாக DELETE என்று உள்ளிடவும்."));
      return;
    }
    if (!password) {
      setError(tr("Enter your current password.", "தற்போதைய கடவுச்சொல்லை உள்ளிடவும்."));
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirm: confirmation }),
      });
      const payload = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !payload?.ok) {
        if (response.status === 403) {
          setError(tr("The password is incorrect. Your account was not deleted.", "கடவுச்சொல் தவறானது. உங்கள் கணக்கு நீக்கப்படவில்லை."));
        } else if (response.status === 409) {
          const message = payload?.error ?? "";
          const tamil =
            message === "Another active administrator is required."
              ? "மற்றொரு செயலில் உள்ள நிர்வாகி தேவை."
              : message === "Deletion already in progress."
                ? "நீக்கம் ஏற்கனவே செயல்பாட்டில் உள்ளது."
                : "இந்தக் கணக்கை இப்போது நீக்க முடியாது.";
          setError(ta ? tamil : (message || tr("This account can’t be deleted right now.", "")));
        } else {
          const message = payload?.error ?? "";
          setError(
            ta
              ? "கணக்கை நீக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்."
              : (message || tr("The account could not be deleted. Please try again.", ""))
          );
        }
        return;
      }
      deleteCurrentUserAccount();
      setDeleted(true);
      showToast({ title: tr("Account deleted.", "கணக்கு நீக்கப்பட்டது."), variant: "success" });
    } catch {
      setError(tr("Network error. Check your connection and try again.", "நெட்வொர்க் பிழை. இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-2xl font-bold text-[var(--foreground)]">
          {tr("Delete Account & Data", "கணக்கு மற்றும் தரவை நீக்கு")}
        </h1>

        {deleted ? (
          <div role="status" className="space-y-3">
            <div className="flex items-start gap-2 rounded-xl border border-[#1F5C42] bg-[#1F5C42]/20 p-4 text-sm text-[var(--foreground)]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2FB373]" />
              <div>
                <p className="font-bold">{tr("Your account has been permanently deleted.", "உங்கள் கணக்கு நிரந்தரமாக நீக்கப்பட்டது.")}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {tr(
                    "Your profile, posts, media, messages, stories and related activity were removed. You have been signed out on this browser.",
                    "உங்கள் சுயவிவரம், பதிவுகள், ஊடகங்கள், செய்திகள், ஸ்டோரிகள் மற்றும் தொடர்புடைய செயல்பாடுகள் நீக்கப்பட்டன. இந்த உலாவியிலிருந்து வெளியேற்றப்பட்டுள்ளீர்கள்."
                  )}
                </p>
              </div>
            </div>
            <Link href={`/${locale}`} className="arena-btn">{tr("Back to Arena", "Arena-க்குத் திரும்பு")}</Link>
          </div>
        ) : !currentUser ? (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-[var(--foreground)]">
              {tr(
                "For your safety, permanent account deletion must be confirmed from a signed-in session with your current password.",
                "பாதுகாப்பிற்காக, நிரந்தரக் கணக்கு நீக்கம் உள்நுழைந்த அமர்வில் உங்கள் தற்போதைய கடவுச்சொல்லுடன் உறுதிப்படுத்தப்பட வேண்டும்."
              )}
            </p>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              {tr(
                "Sign in to the account you want to delete, then return to this page. If you can no longer sign in, contact support from the same email or phone number registered to the account.",
                "நீக்க வேண்டிய கணக்கில் உள்நுழைந்து மீண்டும் இந்தப் பக்கத்திற்கு வரவும். உள்நுழைய முடியவில்லை என்றால், கணக்கில் பதிவு செய்யப்பட்ட அதே மின்னஞ்சல் அல்லது தொலைபேசி எண்ணிலிருந்து ஆதரவைத் தொடர்பு கொள்ளவும்."
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/${locale}/profile`} className="arena-btn bg-action text-white">{tr("Sign in", "உள்நுழை")}</Link>
              <Link href="/contact" className="arena-btn">{tr("Contact support", "ஆதரவைத் தொடர்பு கொள்ள")}</Link>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-[var(--foreground)]">
              {tr(
                "This permanently deletes your Arena account and associated data. This action cannot be undone.",
                "இது உங்கள் Arena கணக்கையும் தொடர்புடைய தரவையும் நிரந்தரமாக நீக்கும். இதைத் திரும்பப் பெற முடியாது."
              )}
            </p>

            <div className="space-y-2 border-t border-[var(--border)] pt-3 text-sm">
              <p className="font-bold text-[var(--foreground)]">{tr("What is permanently deleted", "நிரந்தரமாக நீக்கப்படுவது")}</p>
              <ul className="list-disc space-y-1 pl-5 text-[var(--muted)]">
                <li>{tr("Your login account and profile (name, username, bio, sports details, avatar).", "உங்கள் உள்நுழைவுக் கணக்கு மற்றும் சுயவிவரம் (பெயர், பயனர்பெயர், பயோ, விளையாட்டு விவரங்கள், அவதார்).")}</li>
                <li>{tr("Your posts, reels, photos, videos, comments, likes, saves, stories and highlights.", "உங்கள் பதிவுகள், ரீல்கள், புகைப்படங்கள், வீடியோக்கள், கமெண்ட்கள், லைக்குகள், சேமிப்புகள், ஸ்டோரிகள் மற்றும் சிறப்புத் தொகுப்புகள்.")}</li>
                <li>{tr("Your messages and conversations, teams you own, match entries, reminders, notifications and push subscriptions.", "உங்கள் செய்திகள் மற்றும் உரையாடல்கள், நீங்கள் உருவாக்கிய அணிகள், போட்டிப் பதிவுகள், நினைவூட்டல்கள், அறிவிப்புகள் மற்றும் புஷ் சந்தாக்கள்.")}</li>
              </ul>
              <p className="text-xs text-[var(--muted)]">
                {tr(
                  "Theme and language preferences stay local to your browser and can be cleared anytime.",
                  "தீம் மற்றும் மொழி விருப்பங்கள் உங்கள் உலாவியில் மட்டுமே இருக்கும்; எப்போது வேண்டுமானாலும் அழிக்கலாம்."
                )}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 border-t border-[var(--border)] pt-4">
              <div>
                <label htmlFor="delete-password" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
                  {tr("Current password", "தற்போதைய கடவுச்சொல்")}
                </label>
                <input
                  id="delete-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="arena-field"
                />
              </div>

              <div>
                <label htmlFor="delete-confirm" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
                  {tr("Type DELETE to confirm", "உறுதிப்படுத்த DELETE என்று உள்ளிடவும்")}
                </label>
                <input
                  id="delete-confirm"
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  placeholder="DELETE"
                  className="arena-field"
                />
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-xs text-[var(--muted)]">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
                <span>
                  {tr(
                    "If this is the only active administrator account, deletion is blocked until another administrator exists.",
                    "இது ஒரே செயலில் உள்ள நிர்வாகி கணக்கு என்றால், மற்றொரு நிர்வாகி உருவாகும் வரை நீக்கம் தடுக்கப்படும்."
                  )}
                </span>
              </div>

              {error && (
                <p role="alert" className="text-xs font-semibold text-[var(--accent-crimson-text)]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || confirmation !== "DELETE" || !password}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] text-sm font-bold text-[#F4F1EA] transition hover:opacity-90 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                {submitting
                  ? tr("Deleting account…", "கணக்கு நீக்கப்படுகிறது…")
                  : tr("Permanently delete my account", "என் கணக்கை நிரந்தரமாக நீக்கு")}
              </button>
            </form>
          </>
        )}

        <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <Link href={`/${locale}`} className="hover:underline">{tr("Home", "முகப்பு")}</Link>
          <Link href="/privacy" className="hover:underline">{tr("Read Arena Privacy Policy", "Arena தனியுரிமைக் கொள்கையைப் படிக்க")}</Link>
          <Link href="/contact" className="hover:underline">{tr("Contact Support", "ஆதரவைத் தொடர்பு கொள்ள")}</Link>
        </div>
      </div>
    </main>
  );
}
