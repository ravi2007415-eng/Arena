"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Bookmark, Check, Grid3x3, LogOut, Pencil, UserRound, X } from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { SportGlyph } from "./SportGraphics";

interface ProfileData {
  id: string;
  displayName: string;
  email: string;
  phone?: string;
  role: string;
  verified?: boolean;
  bio?: string;
  avatarUrl?: string;
  createdAt?: string;
}

interface ProfileStats {
  posts: number;
  followers: number;
  following: number;
}

export function ProfileClient() {
  const { locale, currentUser, logout, showToast } = useArena();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [ownPosts, setOwnPosts] = useState<FeedPost[]>([]);
  const [allPosts, setAllPosts] = useState<FeedPost[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [tab, setTab] = useState<"posts" | "saved">("posts");
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const ta = locale === "ta";

  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    void (async () => {
      try {
        const [profileRes, ownRes, allRes, savedRes] = await Promise.all([
          fetch("/api/profile/me", { cache: "no-store" }),
          fetch(`/api/posts?authorId=${encodeURIComponent(currentUser.id)}`, { cache: "no-store" }),
          fetch("/api/posts", { cache: "no-store" }),
          fetch("/api/saved", { cache: "no-store" }),
        ]);
        if (!active) return;
        if (profileRes.ok) {
          const payload = (await profileRes.json()) as { profile?: ProfileData; stats?: ProfileStats };
          if (payload.profile) {
            setProfile(payload.profile);
            setNameDraft(payload.profile.displayName ?? "");
            setBioDraft(payload.profile.bio ?? "");
          }
          if (payload.stats) setStats(payload.stats);
        }
        if (ownRes.ok) {
          const payload = (await ownRes.json()) as { data?: FeedPost[] };
          if (Array.isArray(payload.data)) setOwnPosts(payload.data);
        }
        if (allRes.ok) {
          const payload = (await allRes.json()) as { data?: FeedPost[] };
          if (Array.isArray(payload.data)) setAllPosts(payload.data);
        }
        if (savedRes.ok) {
          const payload = (await savedRes.json()) as { items?: string[] };
          if (Array.isArray(payload.items)) setSavedIds(payload.items);
        }
      } catch {
        // Keep the empty states when the network or storage is unavailable.
      }
    })();
    return () => {
      active = false;
    };
  }, [currentUser]);

  const gridPosts = useMemo(() => {
    if (tab === "saved") return allPosts.filter((post) => savedIds.includes(post.id));
    return ownPosts;
  }, [tab, allPosts, ownPosts, savedIds]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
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
          : { displayName, email, phone, password }),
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

  const handleProfileSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: nameDraft, bio: bioDraft }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; profile?: Partial<ProfileData> }
        | null;
      if (!response.ok || !payload?.ok) {
        showToast({ title: payload?.error ?? (ta ? "சேமிக்க முடியவில்லை." : "Could not save."), variant: "error" });
        return;
      }
      setProfile((previous) => previous
        ? {
            ...previous,
            displayName: payload.profile?.displayName ?? nameDraft,
            bio: payload.profile?.bio ?? bioDraft,
          }
        : previous);
      setEditing(false);
      showToast({ title: ta ? "சுயவிவரம் புதுப்பிக்கப்பட்டது." : "Profile updated.", variant: "success" });
    } catch {
      showToast({ title: ta ? "மீண்டும் முயற்சிக்கவும்." : "Please try again.", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  if (currentUser) {
    const displayNameValue = profile?.displayName || pickLocalized(currentUser.name, locale);
    const role = (profile?.role || currentUser.role).replaceAll("_", " ");
    return (
      <section className="px-4 py-6 sm:px-0" aria-labelledby="profile-title">
        <h1 id="profile-title" className="sr-only">{ta ? "சுயவிவரம்" : "Profile"}</h1>

        <header className="flex items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1F5C42] text-xl font-semibold text-[#F4F1EA]">
            {profile?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              currentUser.avatarInitials || <UserRound className="h-8 w-8" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold">{displayNameValue}</p>
            <p className="truncate text-sm text-[var(--muted)]">{profile?.email || currentUser.email}</p>
            <p className="mt-1 text-xs capitalize text-[var(--muted)]">{role}</p>
          </div>
        </header>

        <dl className="mt-5 grid grid-cols-3 border-y border-[var(--border)] py-3 text-center">
          <div>
            <dt className="text-xs text-[var(--muted)]">{ta ? "பதிவுகள்" : "Posts"}</dt>
            <dd className="text-base font-semibold">{stats?.posts ?? ownPosts.length}</dd>
          </div>
          <div className="border-x border-[var(--border)]">
            <dt className="text-xs text-[var(--muted)]">{ta ? "பின்தொடர்பவர்கள்" : "Followers"}</dt>
            <dd className="text-base font-semibold">{stats?.followers ?? 0}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">{ta ? "பின்தொடர்வது" : "Following"}</dt>
            <dd className="text-base font-semibold">{stats?.following ?? 0}</dd>
          </div>
        </dl>

        {!editing && profile?.bio && (
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{profile.bio}</p>
        )}

        {editing ? (
          <form onSubmit={handleProfileSave} className="mt-4 space-y-3 rounded-xl border border-[var(--border)] p-3">
            <label className="block text-sm font-medium">
              {ta ? "பெயர்" : "Name"}
              <input
                required
                minLength={2}
                maxLength={80}
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              />
            </label>
            <label className="block text-sm font-medium">
              Bio
              <textarea
                rows={3}
                maxLength={200}
                value={bioDraft}
                onChange={(event) => setBioDraft(event.target.value)}
                placeholder={ta ? "உங்களைப் பற்றி சொல்லுங்கள்..." : "Tell people about yourself..."}
                className="mt-1.5 w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
              />
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA] disabled:opacity-60">
                <Check className="h-4 w-4" />
                {saving ? (ta ? "சேமிக்கிறது…" : "Saving…") : (ta ? "சேமி" : "Save")}
              </button>
              <button type="button" onClick={() => setEditing(false)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
                <X className="h-4 w-4" />
                {ta ? "ரத்து" : "Cancel"}
              </button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setEditing(true)} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
            <Pencil className="h-4 w-4" />
            {ta ? "சுயவிவரத்தைத் திருத்து" : "Edit profile"}
          </button>
        )}

        <div className="mt-5 grid grid-cols-2 border-b border-[var(--border)]">
          <button
            type="button"
            aria-pressed={tab === "posts"}
            onClick={() => setTab("posts")}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 border-b-2 text-sm font-semibold ${tab === "posts" ? "border-[#1F5C42] text-[var(--foreground)]" : "border-transparent text-[var(--muted)]"}`}
          >
            <Grid3x3 className="h-4 w-4" />
            {ta ? "பதிவுகள்" : "Posts"}
          </button>
          <button
            type="button"
            aria-pressed={tab === "saved"}
            onClick={() => setTab("saved")}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 border-b-2 text-sm font-semibold ${tab === "saved" ? "border-[#1F5C42] text-[var(--foreground)]" : "border-transparent text-[var(--muted)]"}`}
          >
            <Bookmark className="h-4 w-4" />
            {ta ? "சேமித்தவை" : "Saved"}
          </button>
        </div>

        {gridPosts.length > 0 ? (
          <div className="mt-1 grid grid-cols-3 gap-1">
            {gridPosts.map((post) => (
              <Link
                key={post.id}
                href={`/${locale}/post/${post.id}`}
                className="relative block aspect-square overflow-hidden bg-[var(--surface-elevated)]"
              >
                {post.mediaUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.mediaUrl} alt={pickLocalized(post.title, locale)} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#1F5C42] p-2 text-center text-[#F4F1EA]">
                    <SportGlyph sport={post.sport} className="h-5 w-5" />
                    <span className="line-clamp-3 text-[11px] font-semibold leading-tight">{pickLocalized(post.title, locale)}</span>
                  </span>
                )}
                {!post.approved && (
                  <span className="absolute left-1 top-1 rounded bg-[#C8102E] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                    {ta ? "காத்திருப்பு" : "Pending"}
                  </span>
                )}
              </Link>
            ))}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-[var(--muted)]">
            {tab === "posts"
              ? (ta ? "இன்னும் பதிவுகள் இல்லை." : "No posts yet.")
              : (ta ? "சேமித்தவை இல்லை." : "Nothing saved yet.")}
          </p>
        )}

        <button type="button" onClick={logout} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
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
            <label className="block text-sm font-medium">
              {ta ? "தொலைபேசி (விருப்பம்)" : "Phone (optional)"}
              <input type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </label>
          </>
        )}
        <label className="block text-sm font-medium">
          {ta ? "மின்னஞ்சல்" : "Email"}
          <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
        </label>
        <label className="block text-sm font-medium">
          {ta ? "கடவுச்சொல்" : "Password"}
          <input required type="password" minLength={mode === "signup" ? 8 : undefined} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
        </label>
        {error && <p role="alert" className="text-sm text-[#C8102E]">{error}</p>}
        <button disabled={submitting} type="submit" className="min-h-11 w-full rounded-lg bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA] disabled:opacity-60">
          {submitting ? (ta ? "செயலாக்கப்படுகிறது…" : "Working…") : mode === "signin" ? (ta ? "உள்நுழை" : "Sign in") : (ta ? "கணக்கை உருவாக்கு" : "Create account")}
        </button>
      </form>
    </section>
  );
}
