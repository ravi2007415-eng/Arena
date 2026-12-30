"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BadgeCheck, Lock, Users } from "lucide-react";
import type { FeedPost, Story } from "@/lib/arena-types";
import { useArena } from "../ArenaProvider";
import { PostThumbnail } from "./PostThumbnail";
import { PlayerCard, ProfileAvatar, ShareProfile } from "./ProfileTools";
import { ScoreCards } from "./ScoreCards";
import { Countdown } from "./stories/StoryFrame";
import type { StoryStyle } from "@/lib/story-features";
import { type Person, useAction, useResource, write } from "./community-client";

interface Details {
  profile: Person & {
    team?: string; experience?: string; available?: boolean; links?: string[]; registrations?: number;
  };
  locked: boolean; following: boolean; requested: boolean; restricted: boolean;
  followers?: Person[]; follows?: Person[]; requests?: Person[]; blocked?: Person[]; restrictions?: Person[]; highlights?: (Story&{style?:StoryStyle})[];
  pinnedPosts?: FeedPost[];
}
export function Avatar({ person, large = false }: { person: Person; large?: boolean }) {
  const cls = `${large ? "size-20 text-xl" : "size-10 text-xs"} shrink-0 rounded-full object-cover`;
  // eslint-disable-next-line @next/next/no-img-element
  if (person.avatarUrl) return <img alt="" className={cls} loading="lazy" src={person.avatarUrl} />;
  return <span className={`${cls} grid place-items-center bg-linear-to-br from-indigo-500 to-fuchsia-700 font-bold text-white`}>
    {person.displayName.split(/\s+/).slice(0,2).map(s => s[0]).join("").toUpperCase()}
  </span>;
}
export function PersonLink({ person }: { person: Person }) {
  const { locale } = useArena();
  return <Link href={`/${locale}/u/${person.id}`} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 py-1">
    <Avatar person={person} />
    <span className="min-w-0"><strong className="block truncate">{person.displayName}</strong>
      {person.username && <span className="block truncate text-xs text-muted">@{person.username}</span>}</span>
    {person.verified && <BadgeCheck className="shrink-0 text-link" size={17} />}
  </Link>;
}
export function PeopleSearch({ query, send }: { query: string; send?: (id: string) => void }) {
  const { currentUser } = useArena();
  const { data } = useResource<{ data: Person[] }>(currentUser && query.trim().length >= 2 ?
    `/api/users/search?q=${encodeURIComponent(query.trim())}` : "", 300);
  return <div className="divide-y divide-line text-sm">{data?.data.map(p => send ?
    <button className="arena-row min-h-12 w-full text-left" key={p.id} onClick={() => send(p.id)}><Avatar person={p}/>{p.displayName}</button> :
    <PersonLink key={p.id} person={p} />)}</div>;
}

function Connections({ info, mine, refresh }: { info: Details; mine: boolean; refresh: () => void }) {
  const { ta, run, busy } = useAction();
  const groups = [
    [ta ? "பின்தொடர்பவர்கள்" : "Followers", info.followers, []],
    [ta ? "பின்தொடர்வது" : "Following", info.follows, []],
    [ta ? "கோரிக்கைகள்" : "Requests", info.requests, [["accept",ta ? "ஏற்க" : "Accept"],["decline",ta ? "மறுக்க" : "Decline"]]],
    [ta ? "தடை செய்தவர்கள்" : "Blocked", info.blocked, [["unblock",ta ? "தடை நீக்கு" : "Unblock"]]],
    [ta ? "கட்டுப்படுத்தியவர்கள்" : "Restricted", info.restrictions, [["unrestrict",ta ? "கட்டுப்பாடு நீக்கு" : "Unrestrict"]]],
  ] as const;
  return <div className="space-y-2 text-sm">
    {groups.map(([label, people, actions]) => people && (!actions.length || people.length > 0) ?
      <details key={label}><summary className="cursor-pointer py-2 font-semibold">{label} · {people.length}</summary>
        {people.map(person => <div key={person.id} className="arena-row">
          {actions[0]?.[0] === "unblock" ? <span>{person.displayName}</span> : <PersonLink person={person}/>}
          {actions.map(([action, name]) => <button className="arena-btn" key={action} disabled={busy} onClick={() => run(async () => {
            await write(`/api/people/${person.id}`, { action }, "PATCH"); refresh();
            window.dispatchEvent(new Event("arena:activity"));
            window.dispatchEvent(new Event("arena:connections"));
          })}>{name}</button>)}
        </div>)}
      </details> : null)}
    {!!info.highlights?.length && <div>
      <h3 className="mb-2 font-bold">{ta ? "சிறப்புத் தொகுப்பு" : "Highlights"}</h3>
      <div className="flex snap-x gap-3 overflow-x-auto">{info.highlights.map(s => <div className="w-44 shrink-0 snap-start rounded-xl bg-soft p-2" key={s.id}>
        {s.mediaUrl && (s.video ? <video src={s.mediaUrl} controls playsInline preload="none"/> :
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" loading="lazy" className="max-h-52 w-full rounded-lg object-cover" src={s.mediaUrl}/>)}
        <p className="wrap-anywhere">{s.text}</p>
        {s.style?.stickers?.join(" ")!==s.text&&<p>{s.style?.stickers?.join(" ")}</p>}
        {s.style?.countdown&&<Countdown until={s.style.countdown}/>}
        {mine && <button className="min-h-11 text-danger" onClick={() => run(async () => {
          await write("/api/stories", { id: s.id, highlight: false }, "PATCH"); refresh();
        })}>{ta ? "நீக்கு" : "Remove highlight"}</button>}
      </div>)}</div>
    </div>}
  </div>;
}
export function MyConnections({ id }: { id: string }) {
  const { locale } = useArena();
  const { data, refresh } = useResource<Details>(`/api/people/${id}`);
  if (!data) return null;
  return <details className="my-2">
    <summary className="flex min-h-11 cursor-pointer items-center justify-center gap-2 text-sm font-semibold text-link">
      <Users size={17} />{locale === "ta" ? "நண்பர்கள் மற்றும் சிறப்புத் தொகுப்பு" : "Connections & highlights"}
      {!!data.requests?.length && <span className="rounded-full bg-action px-2 text-white">{data.requests.length}</span>}
    </summary><Connections info={data} mine refresh={refresh}/>
  </details>;
}
export function PlayerProfile() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, syncFollowing } = useArena();
  const { run, ta, locale, busy, t } = useAction();
  const router = useRouter();
  // useParams already escapes the leading @ as %40.
  const { data, error, refresh } = useResource<Details>(`/api/people/${id}`);
  const p = data?.profile;
  const grid = useResource<{ data: FeedPost[] }>(p && !data.locked ? `/api/posts?type=feed&authorId=${p.id}` : "");
  if (!p || !data) return <div className="p-8 text-center">{error ? <button className="arena-btn" onClick={refresh}>{ta ? "சுயவிவரம் கிடைக்கவில்லை. மீண்டும் முயல்க" : "Profile unavailable. Retry"}</button> : "…"}</div>;
  const mine = currentUser?.id === p.id;
  const address = `/${locale}/u/${p.id}`;
  function act(action: string) {
    void run(async () => {
      const targetId = data!.profile.id;
      if (action === "follow" || action === "unfollow") {
        const result = await write<{ following: boolean }>("/api/follows", { targetId, action });
        syncFollowing(targetId, result.following);
      } else {
        await write(`/api/people/${targetId}`, { action }, "PATCH");
        if (action === "block") syncFollowing(targetId, false);
      }
      window.dispatchEvent(new Event("arena:activity"));
      if (action === "block") {
        router.push(`/${locale}`);
        router.refresh();
      } else {
        refresh();
      }
    });
  }
  const pinned = data.locked ? [] : (data.pinnedPosts ?? []);
  const pinnedIds = new Set(pinned.map(post => post.id));
  const posts = [...pinned, ...(grid.data?.data ?? []).filter(post => !pinnedIds.has(post.id))];
  const card = { ...p, links: p.links ?? [] };
  return <section className="space-y-4 p-4">
    <div className="flex items-center gap-4">
      <ProfileAvatar name={p.displayName} src={p.avatarUrl}><Avatar person={p} large/></ProfileAvatar>
      <div className="min-w-0 wrap-anywhere"><h1 className="text-xl font-bold">{p.displayName} {p.verified && <BadgeCheck className="inline text-link"/>}</h1>
        {p.username && <p className="text-muted">@{p.username}</p>}</div></div>
    {mine ? <Link className="arena-btn" href={`/${locale}/profile`}>{t("navigation.profile")}</Link> : currentUser ?
      <div className="arena-row">
        <button className="arena-btn bg-action text-white" disabled={busy} onClick={() => act(data.following || data.requested ? "unfollow" : "follow")}>
          {data.requested ? (ta ? "கோரிக்கையை ரத்து செய்" : "Cancel request") : data.following ? (ta ? "பின்தொடர்வதை நிறுத்து" : "Unfollow") : t("social.followOrganizer")}</button>
        {!data.locked && !data.restricted && <button className="arena-btn" disabled={busy} onClick={() => run(async () => {
          const thread = await write<{ data: { id: string } }>("/api/messages/conversations", { targetId: p.id });
          router.push(`/${locale}/messages?conversation=${encodeURIComponent(thread.data.id)}`);
        })}>{ta ? "செய்தி அனுப்பு" : "Message"}</button>}
        <button className="arena-btn" disabled={busy} onClick={() => act(data.restricted ? "unrestrict" : "restrict")}>
          {data.restricted ? (ta ? "கட்டுப்பாடு நீக்கு" : "Unrestrict") : (ta ? "கட்டுப்படுத்து" : "Restrict")}</button>
        <button className="arena-btn text-danger" disabled={busy} onClick={() => confirm(ta ? "இவரைத் தடுக்கவா?" : "Block this person and remove follows?") && act("block")}>{ta ? "தடு" : "Block"}</button>
      </div> : <Link className="arena-btn" href={`/${locale}/profile?next=${address}`}>{ta ? "உள்நுழை" : "Sign in"}</Link>}
    <div className="arena-row">
      <ShareProfile id={p.username ? `@${p.username}` : p.id} displayName={p.displayName} private={!!p.private}/>
    </div>
    {data.locked ? <p className="arena-panel"><Lock size={18} className="mr-2 inline"/>{ta ? "தனிப்பட்ட கணக்கு" : "Private account"}</p> : <>
      <div className="space-y-1 wrap-anywhere text-sm"><p>{p.bio}</p><strong>{[p.sports,p.position].filter(Boolean).join(" · ")}</strong><p>{p.achievements}</p>
        <p className="text-muted">{ta ? "போட்டிப் பதிவுகள்" : "Match registrations"} · {p.registrations}</p></div>
      <PlayerCard profile={card} omit={["sports", "position", "achievements", "registrations"]}/>
      <ScoreCards playerId={p.id}/>
      <Connections info={data} mine={mine} refresh={refresh}/>
      {grid.error && <button className="arena-btn" onClick={grid.refresh}>{ta ? "பதிவுகளை மீண்டும் ஏற்று" : "Retry loading posts"}</button>}
      <div className="grid grid-cols-3 gap-1">{posts.map(post =>
        <Link key={post.id} href={`/${locale}/post/${post.id}`} className="relative aspect-[3/4] overflow-hidden">
          <PostThumbnail post={post}/>
          {pinnedIds.has(post.id) && <span className="absolute top-1 right-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            {ta ? "பின்" : "Pinned"}</span>}
        </Link>)}</div>
    </>}
  </section>;
}

export function SendPost({ id, close }: { id: string; close: () => void }) {
  const [query, setQuery] = useState("");
  const { run, ta } = useAction();
  const { showToast } = useArena();
  return <div className="max-h-[38dvh] overflow-auto">
    <input className="arena-field" placeholder={ta ? "செய்தியாக அனுப்ப பெயரைத் தேடுக" : "Send in Messages · Search people"} value={query} onChange={e => setQuery(e.target.value)}/>
    <PeopleSearch query={query} send={targetId => run(async () => {
      const { data } = await write<{data:{id:string}}>("/api/messages/conversations", { targetId });
      await write(`/api/messages/conversations/${data.id}`, { postId: id });
      close(); showToast({ title: ta ? "அனுப்பப்பட்டது" : "Post sent", variant: "success" });
    })}/>
  </div>;
}
