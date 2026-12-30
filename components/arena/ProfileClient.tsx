"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Bookmark, Check, Clapperboard, Grid3x3, LogOut, Pencil, Pin, UserRound, X } from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import Image from "next/image";
import { useArena } from "../ArenaProvider";
import { ArenaLogo } from "./ArenaLogo";
import { PostThumbnail } from "./PostThumbnail";
import { MyConnections } from "./People";
import { CreatorAnalytics } from "./CreatorAnalytics";
import { SavedCollections } from "./SavedCollections";
import { PlayerCard, ProfileAvatar, ShareProfile } from "./ProfileTools";
import { ScoreCards } from "./ScoreCards";
import { BadgeCheck } from "lucide-react";
import { upload, useAction, useResource, write } from "./community-client";

interface ProfileData {
  username?: string;
  private?: boolean;
  sports?: string;
  position?: string;
  achievements?: string;
  team?: string;
  experience?: string;
  available?: boolean;
  links?: string[];
  registrations?: number;
  pinnedPosts?: FeedPost[];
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
  const { currentUser } = useArena();
  return <ProfileView key={currentUser?.id ?? "guest"} />;
}

function ProfileView() {
  const { locale, currentUser, logout, showToast, t } = useArena();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [signupUsername, setSignupUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [tab, setTab] = useState<"posts" | "reels" | "saved" | "drafts" | "scheduled" | "archive">("posts");
  const [pinnedPosts, setPinnedPosts] = useState<FeedPost[]>([]);
  const { run, busy } = useAction();
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const ta = locale === "ta";
  const userId = currentUser?.id;

  useEffect(() => {
    const refresh = () => setAttempt(value => value + 1);
    window.addEventListener("arena:connections", refresh);
    return () => window.removeEventListener("arena:connections", refresh);
  }, []);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void fetch("/api/profile/me", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Profile unavailable");
        const { profile, stats } = (await response.json()) as { profile?: ProfileData; stats?: ProfileStats };
        if (controller.signal.aborted) return;
        if (profile?.id !== userId) throw new Error("Unexpected profile");
        setProfile(profile);
        setPinnedPosts(profile.pinnedPosts ?? []);
        setStats(stats ?? null);
        setProfileError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setProfileError(true);
      });
    return () => controller.abort();
  }, [userId, attempt]);

  const library = useResource<{ data: FeedPost[] }>(
    userId ? `/api/posts?type=feed&library=1&authorId=${encodeURIComponent(userId)}` : "");

  const gridPosts = useMemo(() => {
    const ownPosts = library.data?.data ?? [];
    if (tab === "drafts") return ownPosts.filter(p => p.isDraft && !p.archived);
    if (tab === "scheduled") return ownPosts.filter(p => p.scheduled && !p.archived).reverse();
    if (tab === "archive") return ownPosts.filter(p => p.archived);
    const base = ownPosts.filter(p => !p.archived && !p.isDraft && !p.scheduled && (tab !== "reels" || p.mediaKind === "video"));
    if (tab !== "posts") return base;
    const live = pinnedPosts.filter(p => p.approved && !p.archived && !p.isDraft);
    const ids = new Set(live.map(p => p.id));
    return [...live, ...base.filter(p => !ids.has(p.id))];
  }, [tab, library.data, pinnedPosts]);

  const togglePin = (postId: string, pin: boolean) => {
    void run(async () => {
      try {
        const result = await write<{ pinnedPosts: FeedPost[] }>("/api/profile/me/pins", { postId, pin }, "PATCH");
        setPinnedPosts(result.pinnedPosts ?? []);
        showToast({ title: pin ? (ta ? "பதிவு பின் செய்யப்பட்டது." : "Post pinned.") : (ta ? "பின் நீக்கப்பட்டது." : "Post unpinned."), variant: "success" });
      } catch (error) {
        const code = error instanceof Error ? error.message : "";
        showToast({ title: code === "409" ? (ta ? "முதலில் ஒரு பதிவை அன்பின் செய்யவும்." : "Unpin a post first — up to 3 pins.") : (ta ? "மீண்டும் முயற்சிக்கவும்." : "Please try again."), variant: "error" });
      }
    });
  };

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
          : { displayName, email, phone, password, username: signupUsername.trim() || undefined }),
      });
      const result = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        const tamil = response.status === 401 ? "உள்நுழைவு விவரங்கள் தவறானவை." :
          response.status === 409 ? "இந்த மின்னஞ்சல், தொலைபேசி எண் அல்லது பயனர் பெயர் ஏற்கனவே பயன்பாட்டில் உள்ளது." :
          response.status === 400 ? "உங்கள் கணக்கு விவரங்களைச் சரிபார்க்கவும்." :
          "இப்போது இணைக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.";
        setError(ta ? tamil : result.error ?? "Could not sign in.");
        return;
      }
      const returnPath = new URLSearchParams(window.location.search).get("next");
      const destination = returnPath?.startsWith(`/${locale}/`) || returnPath === `/${locale}` ? returnPath : `/${locale}/profile`;
      window.location.assign(destination);
    } catch {
      setError(ta ? "இணைப்பு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்." : "Connection failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    try {
      const links = String(fields.get("links") ?? "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      const response = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: nameDraft, bio: bioDraft, username: fields.get("username") || undefined,
          private: fields.has("private"), position: fields.get("position"), sports: fields.get("sports"), achievements: fields.get("achievements"),
          team: fields.get("team"), experience: fields.get("experience"), available: fields.has("available"), links }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; profile?: Partial<ProfileData> }
        | null;
      if (!response.ok || !payload?.ok) {
        showToast({
          title: response.status === 409 ? (ta ? "பயனர்பெயர் ஏற்கனவே உள்ளது." : "Username taken.") :
            !ta && payload?.error ? payload.error : (ta ? "சேமிக்க முடியவில்லை." : "Could not save."),
          variant: "error",
        });
        return;
      }
      setProfile((previous) => previous
        ? {
            ...previous,
            ...payload.profile,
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
      <section className="px-4 py-6 md:px-0" aria-labelledby="profile-title">
        <h1 id="profile-title" className="sr-only">{ta ? "சுயவிவரம்" : "Profile"}</h1>

        <header className="flex items-center gap-4">
          <ProfileAvatar name={displayNameValue} src={profile?.avatarUrl}>
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-linear-to-br from-indigo-500 to-fuchsia-700 text-xl font-bold text-white">
              {profile?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatarUrl} alt={`${displayNameValue} · Profile photo`} className="h-full w-full object-cover" />
              ) : (
                currentUser.avatarInitials || <UserRound className="h-8 w-8" />
              )}
            </div>
          </ProfileAvatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold">{displayNameValue} {profile?.verified&&<BadgeCheck className="inline text-link" aria-label={ta?"சரிபார்க்கப்பட்டது":"Verified"}/>}</p>
            {profile && <Link className="block truncate text-sm text-link" href={`/${locale}/u/${profile.username ? `@${profile.username}` : profile.id}`}>
              {profile.username ? `@${profile.username}` : (ta ? "என் பக்கம்" : "View profile")}
            </Link>}
            <p className="truncate text-sm text-[var(--muted)]">{profile?.email || currentUser.email}</p>
            <p className="mt-1 text-xs capitalize text-[var(--muted)]">{role}</p>
          </div>
        </header>

        <dl className="profile-stats mt-5 grid grid-cols-3 border-y border-[var(--border)] py-3 text-center">
          <div>
            <dt className="text-xs text-[var(--muted)]">{ta ? "பதிவுகள்" : "Posts"}</dt>
            <dd className="text-base font-semibold">{stats?.posts ?? library.data?.data.length ?? "—"}</dd>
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
          <p className="mt-3 whitespace-pre-line wrap-anywhere text-sm leading-relaxed">{profile.bio}</p>
        )}

        {editing ? (
          <form onSubmit={handleProfileSave} className="mt-4 space-y-3 rounded-xl border border-[var(--border)] p-3">
            <label className="block text-sm">{ta ? "சுயவிவரப் படம்" : "Profile photo"}
              <input className="arena-field" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) void run(async () => {
                    const { avatarUrl } = await write<{ avatarUrl: string }>("/api/profile/me", upload(file));
                    setProfile(p => p ? { ...p, avatarUrl } : p);
                  });
                }}/>
            </label>
            <label className="block text-sm">{ta ? "பயனர்பெயர்" : "Username"}
              <input name="username" className="arena-field" defaultValue={profile?.username} pattern="[a-zA-Z0-9_]{3,24}" maxLength={24} required/>
            </label>
            <label className="block text-sm font-medium">
              {ta ? "பெயர்" : "Name"}
              <input
                required
                minLength={2}
                maxLength={80}
                disabled={saving}
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              />
            </label>
            <label className="block text-sm font-medium">
              {ta ? "அறிமுகம்" : "Bio"}
              <textarea
                rows={3}
                maxLength={200}
                disabled={saving}
                value={bioDraft}
                onChange={(event) => setBioDraft(event.target.value)}
                placeholder={ta ? "உங்களைப் பற்றி சொல்லுங்கள்..." : "Tell people about yourself..."}
                className="mt-1.5 w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
              />
            </label>
            {(["sports","position","achievements"] as const).map((key,i) => <label className="block text-sm" key={key}>
              {(ta ? ["விளையாட்டுகள்","ஆடும் நிலை","சாதனைகள்"] : ["Sports","Position","Achievements"])[i]}
              <input name={key} className="arena-field" defaultValue={profile?.[key]} maxLength={i===2?300:80}/>
            </label>)}
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm">{ta ? "அணி / கிளப்" : "Team / club"}
                <input name="team" className="arena-field" defaultValue={profile?.team} maxLength={80}/>
              </label>
              <label className="block text-sm">{ta ? "அனுபவம்" : "Experience"}
                <input name="experience" className="arena-field" defaultValue={profile?.experience} maxLength={80}/>
              </label>
            </div>
            <label className="block text-sm">{ta ? "இணைப்புகள் (HTTPS, ஒரு வரிக்கு ஒன்று)" : "Links (HTTPS, one per line, up to 3)"}
              <textarea name="links" rows={2} className="arena-field resize-y" defaultValue={(profile?.links ?? []).join("\n")}
                placeholder={"https://..."} />
            </label>
            <label className="arena-row min-h-11 text-sm"><input name="available" type="checkbox" defaultChecked={profile?.available}/>
              {ta ? "விளையாடத் தயார்" : "Available to play"}</label>
            <label className="arena-row min-h-11 text-sm"><input name="private" type="checkbox" defaultChecked={profile?.private}/>
              {ta ? "தனிப்பட்ட கணக்கு" : "Private account"}</label>
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-white disabled:opacity-60">
                <Check className="h-4 w-4" />
                {saving ? (ta ? "சேமிக்கிறது…" : "Saving…") : (ta ? "சேமி" : "Save")}
              </button>
              <button type="button" disabled={saving} onClick={() => setEditing(false)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
                <X className="h-4 w-4" />
                {ta ? "ரத்து" : "Cancel"}
              </button>
            </div>
          </form>
        ) : profileError ? (
          <div role="alert" className="mt-4 text-center text-sm">
            {ta ? "சுயவிவரத்தை ஏற்ற முடியவில்லை." : "Could not load profile."}
            <button type="button" className="min-h-11 px-3 font-semibold text-link" onClick={() => {
              setProfileError(false);
              setAttempt((value) => value + 1);
            }}>
              {ta ? "மீண்டும் முயற்சி" : "Try again"}
            </button>
          </div>
        ) : (
          <div className="arena-row mt-4">
            <button type="button" disabled={profile?.id !== userId} onClick={() => {
              if (!profile || profile.id !== userId) return;
              setNameDraft(profile.displayName);
              setBioDraft(profile.bio ?? "");
              setEditing(true);
            }} className="arena-btn flex-1 justify-center disabled:opacity-50">
              <Pencil className="h-4 w-4" />
              {ta ? "சுயவிவரத்தைத் திருத்து" : "Edit profile"}
            </button>
            <div className="flex flex-1">
              <ShareProfile id={profile?.username ? `@${profile.username}` : currentUser.id} displayName={displayNameValue} private={profile?.private} />
            </div>
          </div>
        )}

        {!editing && profile && (
          <PlayerCard profile={{ ...profile, registrations: profile.registrations ?? 0 }} omit={["sports", "position", "achievements"]} />
        )}
        {!editing&&<ScoreCards playerId={currentUser.id}/>}
        <CreatorAnalytics />
        <MyConnections id={currentUser.id}/>
        <div className="arena-row library-tabs justify-center">
          <button className="arena-btn" aria-pressed={tab==="drafts"} onClick={()=>setTab("drafts")}>{ta ? "வரைவுகள்" : "Drafts"}</button>
          <button className="arena-btn" aria-pressed={tab==="scheduled"} onClick={()=>setTab("scheduled")}>{ta ? "திட்டமிட்டவை" : "Scheduled"}</button>
          <button className="arena-btn" aria-pressed={tab==="archive"} onClick={()=>setTab("archive")}>{ta ? "காப்பகம்" : "Archive"}</button>
        </div>
        <div className="mt-3 grid grid-cols-3 border-b border-line">
          <button
            type="button"
            aria-pressed={tab === "posts"}
            onClick={() => setTab("posts")}
            className="feed-tab inline-flex items-center justify-center gap-1.5 text-sm"
          >
            <Grid3x3 className="h-4 w-4" />
            {ta ? "பதிவுகள்" : "Posts"}
          </button>
          <button aria-pressed={tab === "reels"} onClick={() => setTab("reels")} className="feed-tab inline-flex items-center justify-center gap-1.5 text-sm">
            <Clapperboard size={16} />{ta ? "ரீல்ஸ்" : "Reels"}
          </button>
          <button
            type="button"
            aria-pressed={tab === "saved"}
            onClick={() => setTab("saved")}
            className="feed-tab inline-flex items-center justify-center gap-1.5 text-sm"
          >
            <Bookmark className="h-4 w-4" />
            {ta ? "சேமித்தவை" : "Saved"}
          </button>
        </div>

        {tab === "saved" ? (
          <SavedCollections />
        ) : library.error ? (
          <div role="status" className="my-6 space-y-3 text-center text-sm">
            <p>{ta ? "பதிவுகளை ஏற்ற முடியவில்லை." : "Couldn’t load your posts."}</p>
            <button className="arena-btn" disabled={library.loading} onClick={library.refresh}>{t("common.tryAgain")}</button>
          </div>
        ) : !library.data ? (
          <p role="status" className="my-6 text-center text-sm text-muted">{t("social.loadingMatchNotices")}</p>
        ) : gridPosts.length > 0 ? (
          <div className="mt-1 grid grid-cols-3 gap-1">
            {gridPosts.map((post) => {
              const pinned = tab === "posts" && pinnedPosts.some(item => item.id === post.id);
              const canPin = tab === "posts" && post.approved && !post.isDraft && !post.archived;
              return (
                <div className="relative min-w-0" key={post.id}>
                  <Link
                    href={`/${locale}/post/${post.id}`}
                    className="relative block aspect-[3/4] overflow-hidden bg-soft"
                  >
                    <PostThumbnail post={post} />
                    {post.scheduled && post.publishAt && <time dateTime={post.publishAt} className="absolute inset-x-0 bottom-0 bg-black/75 px-1 py-1.5 text-center text-xs text-white">
                      {new Date(post.publishAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}
                    </time>}
                    {!post.approved && !post.isDraft && (
                      <span className="absolute left-1 top-1 rounded bg-[#C8102E] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                        {post.status === "rejected" ? (ta ? "நிராகரிப்பு" : "Rejected") : (ta ? "காத்திருப்பு" : "Pending")}
                      </span>
                    )}
                    {pinned && (
                      <span className="absolute top-1 left-1 inline-flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                        <Pin size={10} />{ta ? "பின்" : "Pinned"}
                      </span>
                    )}
                  </Link>
                  {canPin && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={pinned}
                      aria-label={`${pinned ? (ta ? "பின் நீக்கு" : "Unpin post") : (ta ? "பதிவை பின் செய்" : "Pin post")}: ${pickLocalized(post.title, locale)}`}
                      onClick={() => togglePin(post.id, !pinned)}
                      className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-black/65 text-white backdrop-blur-sm disabled:opacity-50"
                    >
                      <Pin size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-[var(--muted)]">
            {tab === "archive" || tab === "drafts" || tab === "scheduled" ? (ta ? "பதிவுகள் இல்லை." : "No posts here yet.") : tab === "reels" ? (ta ? "இன்னும் ரீல்ஸ் இல்லை." : "No reels yet.") : tab === "posts"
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

  const field = "arena-field mt-1.5 min-h-12 rounded-2xl px-4 font-normal placeholder:text-muted";

  if (mode === "signup") {
    return (
      <section className="mx-auto w-full max-w-[460px] px-4 py-8 sm:px-0" aria-labelledby="profile-title">
        <div className="mb-6 flex items-center gap-3">
          <ArenaLogo className="h-9 w-9" />
          <span className="text-sm font-semibold tracking-wide text-muted">ARENA</span>
        </div>

        <h1 id="profile-title" className="text-2xl font-bold">
          {ta ? "Arena-வில் தொடங்குங்கள்" : "Get started on Arena"}
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          {ta
            ? "போட்டிகளில் இணையவும், அணிகளைப் பின்தொடரவும் Arena கணக்கை உருவாக்கவும்."
            : "Create an Arena account to join tournaments, follow teams, and share moments."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold">
              {ta ? "மின்னஞ்சல்" : "Email"}
              <input
                required
                type="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={field}
              />
            </label>
          </div>

          <label className="block text-sm font-semibold">
            {ta ? "கடவுச்சொல்" : "Password"}
            <input
              required
              type="password"
              minLength={8}
              autoComplete="new-password"
              placeholder={ta ? "குறைந்தது 8 எழுத்துகள்" : "At least 8 characters"}
              maxLength={256}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={field}
            />
          </label>

          <label className="block text-sm font-semibold">
            {ta ? "தொலைபேசி (விருப்பம்)" : "Phone (optional)"}
            <input type="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} className={field}/>
          </label>

          <label className="block text-sm font-semibold">
            {ta ? "பெயர்" : "Name"}
            <input
              required
              autoComplete="name"
              maxLength={80}
              placeholder={ta ? "முழுப் பெயர்" : "Full name"}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className={field}
            />
          </label>

          <label className="block text-sm font-semibold">
            {ta ? "பயனர் பெயர் (விருப்பம்)" : "Username (optional)"}
            <input
              autoComplete="username"
              pattern="[a-zA-Z0-9_]{3,24}" maxLength={24}
              aria-describedby="username-hint"
              value={signupUsername}
              onChange={(event) => setSignupUsername(event.target.value)}
              className={field}
            />
            <span id="username-hint" className="text-xs font-normal text-muted">{ta ? "3–24 ஆங்கில எழுத்துகள், எண்கள் அல்லது _" : "3–24 letters, numbers or underscores"}</span>
          </label>

          <p className="text-xs leading-relaxed text-muted">
            {ta ? "கணக்கை உருவாக்கினால், இவற்றை ஏற்கிறீர்கள்: " : "By creating an account, you agree to Arena’s "}
            <Link href="/terms" className="text-link underline">{ta ? "விதிமுறைகள்" : "Terms"}</Link>
            {ta ? " மற்றும் " : " and "}
            <Link href="/privacy" className="text-link underline">{ta ? "தனியுரிமைக் கொள்கை" : "Privacy Policy"}</Link>.
          </p>

          {error && <p role="alert" className="text-sm text-danger">{error}</p>}

          <div className="space-y-2.5 pt-1">
            <button
              disabled={submitting}
              type="submit"
              className="h-12 w-full rounded-full bg-[#0064e0] px-4 text-sm font-semibold text-white transition hover:bg-[#0056c2] disabled:opacity-60"
            >
              {submitting ? (ta ? "செயலாக்கப்படுகிறது…" : "Working…") : (ta ? "கணக்கை உருவாக்கு" : "Create account")}
            </button>
            <button
              type="button"
              onClick={() => { setMode("signin"); setPassword(""); setError(""); }}
              className="h-12 w-full rounded-full bg-[#26292e] px-4 text-sm font-semibold text-white transition hover:bg-[#32363c]"
            >
              {ta ? "என்னிடம் ஏற்கனவே கணக்கு உள்ளது" : "I already have an account"}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="mx-auto grid min-h-[calc(100dvh-7rem)] w-full max-w-6xl grid-cols-1 lg:min-h-dvh lg:grid-cols-2" aria-labelledby="profile-title">
      <div className="hidden flex-col justify-between px-8 py-10 lg:flex">
        <div>
          <ArenaLogo className="h-12 w-12" />
        </div>

        <div className="my-auto flex flex-col items-center text-center">
          <p className="max-w-md text-3xl font-semibold leading-tight">
            {ta ? "உங்கள் " : "See everyday moments from "}
            <span className="bg-gradient-to-r from-[#ff7a00] via-[#ff0069] to-[#d300c5] bg-clip-text text-transparent">
              {ta ? "விளையாட்டு உலகம்." : "your sports arena."}
            </span>
          </p>

          <div className="relative mt-10 flex h-72 w-80 items-center justify-center">
            <Image width={144} height={192} unoptimized
              src="/sports/cricket.webp"
              alt=""
              className="absolute left-2 top-8 h-48 w-36 -rotate-6 rounded-2xl border border-white/15 object-cover shadow-2xl"
            />
            <Image width={144} height={192} unoptimized
              src="/sports/football.webp"
              alt=""
              className="absolute right-2 top-8 h-48 w-36 rotate-6 rounded-2xl border border-white/15 object-cover shadow-2xl"
            />
            <Image width={176} height={240} unoptimized
              src="/sports/stadium.webp"
              alt=""
              className="relative z-10 h-60 w-44 rounded-3xl border-2 border-white/20 object-cover shadow-2xl"
            />
          </div>
        </div>

        <div className="text-xs text-muted">Arena · {ta ? "தமிழ்நாடு" : "Tamil Nadu"}</div>
      </div>

      <div className="flex flex-col justify-center border-line px-4 py-10 sm:px-10 lg:border-l lg:bg-soft">
        <div className="mx-auto w-full max-w-[380px]">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <ArenaLogo className="h-10 w-10" />
            <span className="text-lg font-bold">Arena</span>
          </div>

          <h1 id="profile-title" className="text-2xl font-semibold">
            {ta ? "Arena-வில் இணைக" : "Welcome to Arena"}
          </h1>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <input
              required
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              maxLength={254}
              aria-label={ta ? "மொபைல் எண், பயனர் பெயர் அல்லது மின்னஞ்சல்" : "Mobile number, username or email"}
              placeholder={ta ? "மொபைல் எண், பயனர் பெயர் அல்லது மின்னஞ்சல்" : "Mobile number, username or email"}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={field}
            />
            <input
              required
              type="password"
              autoComplete="current-password"
              aria-label={ta ? "கடவுச்சொல்" : "Password"}
              placeholder={ta ? "கடவுச்சொல்" : "Password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={field}
            />

            {error && <p role="alert" className="text-sm text-danger">{error}</p>}

            <button
              disabled={submitting}
              type="submit"
              className="mt-2 h-12 w-full rounded-full bg-[#0064e0] px-4 text-sm font-semibold text-white transition hover:bg-[#0056c2] disabled:opacity-60"
            >
              {submitting ? (ta ? "செயலாக்கப்படுகிறது…" : "Working…") : (ta ? "உள்நுழை" : "Sign in")}
            </button>
          </form>

          <div className="mt-4 text-center">
            <Link href="/contact" className="text-sm font-medium text-link hover:underline">
              {ta ? "உள்நுழைய உதவி பெறுக" : "Get help signing in"}
            </Link>
          </div>

          <div className="mt-10 space-y-3">
            <button
              type="button"
              onClick={() => { setMode("signup"); setPassword(""); setError(""); }}
              className="h-12 w-full rounded-full border border-link px-4 text-sm font-semibold text-link transition hover:bg-[#0064e0]/10"
            >
              {ta ? "கணக்கை உருவாக்கு" : "Create account"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
