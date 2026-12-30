"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { useArena } from "../ArenaProvider";
import { Avatar, PersonLink } from "./People";
import type { Trend } from "@/lib/discovery";
import { type Person, useResource } from "./community-client";

interface PeoplePage { data: Person[]; cursor?: string | null }

export function TrendingTopics({ trending, onSport }: { trending: Trend[]; onSport?: (sport: string) => void }) {
  const { locale, t } = useArena();
  const ta = locale === "ta";
  if (!trending.length) return null;
  const chip = "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-soft px-3 text-sm font-semibold";
  return <section aria-label={ta ? "டிரெண்டிங் தலைப்புகள்" : "Trending topics"} className="my-3">
    <h2 className="mb-1 px-3 text-xs font-bold tracking-wide text-muted uppercase sm:px-0">
      {ta ? "இப்போது டிரெண்டிங்" : "Trending now"}
    </h2>
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-1 sm:px-0">
      {trending.map(item => item.tag ? (
        <Link key={`tag-${item.tag}`} className={chip} href={`/${locale}/explore?q=${encodeURIComponent(`#${item.tag}`)}`}>
          #{item.tag}<span className="text-xs font-normal text-muted">{item.count}</span>
        </Link>
      ) : item.sport ? (onSport ? (
        <button key={`sport-${item.sport}`} type="button" className={chip} onClick={() => onSport(item.sport!)}>
          {t(`sports.${item.sport}`)}<span className="text-xs font-normal text-muted">{item.count}</span>
        </button>
      ) : (
        <Link key={`sport-${item.sport}`} className={chip} href={`/${locale}/explore?q=${encodeURIComponent(t(`sports.${item.sport}`))}`}>
          {t(`sports.${item.sport}`)}<span className="text-xs font-normal text-muted">{item.count}</span>
        </Link>
      )) : null)}
    </div>
  </section>;
}

function Follow({ person }: { person: Person }) {
  const { t, followedOrganizerIds, toggleFollowOrganizer } = useArena();
  const following = followedOrganizerIds.includes(person.id);
  const label = following ? t("social.rankFollowing") : t("social.followOrganizer");
  return <button type="button" aria-pressed={following} aria-label={`${label} · ${person.displayName}`}
    className="min-h-11 shrink-0 text-xs font-bold text-link" onClick={() => toggleFollowOrganizer(person.id)}>
    {label}
  </button>;
}

export function SuggestedPlayers({ compact = false }: { compact?: boolean }) {
  const { locale, currentUser, t } = useArena();
  const ta = locale === "ta";
  const { data, error, refresh } = useResource<PeoplePage>(currentUser ? "/api/users/search?suggested=1" : "");
  if (!currentUser || (!error && !data?.data.length)) return null;
  return <section className="my-4 text-sm">
    <h2 className="mb-2 font-bold">{compact ? (ta ? "பரிந்துரைகள்" : "Suggested for you")
      : (ta ? "பரிந்துரைக்கப்படும் வீரர்கள்" : "Suggested players")}</h2>
    {error ? <button className="arena-btn" onClick={refresh}>{t("common.tryAgain")}</button> :
      <div className={compact ? "grid gap-2" : "flex snap-x gap-2 overflow-x-auto p-1"}>
        {data?.data.slice(0, compact ? 4 : 6).map(person => compact ?
          <div className="flex min-w-0 items-center gap-2" key={person.id}>
            <PersonLink person={person} /><Follow person={person} />
          </div> :
          <div key={person.id} className="flex w-36 shrink-0 snap-start flex-col items-center rounded-xl border border-line px-2 pt-3">
            <Link href={`/${locale}/u/${encodeURIComponent(person.id)}`} className="flex w-full flex-1 flex-col items-center">
              <Avatar person={person} />
              <span className="mt-2 flex max-w-full items-center gap-1">
                <strong className="truncate">{person.displayName}</strong>
                {person.verified && <BadgeCheck size={14} className="shrink-0 text-link" />}
              </span>
              {person.username && <span className="max-w-full truncate text-xs text-muted">@{person.username}</span>}
            </Link>
            <Follow person={person} />
          </div>)}
      </div>}
  </section>;
}

export function PeopleResults({ url, preview, more, cursor }: {
  url: string; preview: boolean; more: () => void; cursor?: string;
}) {
  const { locale, t } = useArena();
  const ta = locale === "ta";
  const [expanded, setExpanded] = useState(false);
  const { data, error, refresh } = useResource<PeoplePage>(url + (cursor ? `&cursor=${cursor}` : ""), cursor ? 0 : 300);
  if (error) return <div role="status" className="my-3 text-sm">
    {ta ? "நபர்களை ஏற்ற முடியவில்லை." : "Couldn’t load people."}
    <button className="ml-2 min-h-11 font-bold text-link" onClick={refresh}>{t("common.tryAgain")}</button>
  </div>;
  if (!data) return <p role="status" className="py-3 text-sm text-muted">{ta ? "தேடுகிறது…" : "Searching people…"}</p>;
  if (!data.data.length) return preview || cursor ? null :
    <p role="status" className="py-6 text-center text-sm text-muted">{ta ? "யாரும் கிடைக்கவில்லை." : "No people found."}</p>;
  return <div className="text-sm">
    <div className="divide-y divide-line">
      {data.data.slice(0, preview ? 3 : undefined).map(person => <PersonLink key={person.id} person={person} />)}
    </div>
    {preview && data.data.length > 3 && <button className="min-h-11 font-bold text-link" onClick={more}>
      {ta ? "அனைவரையும் காண்க" : "See all people"}
    </button>}
    {!preview && data.cursor && (expanded ?
      <PeopleResults key={data.cursor} url={url} cursor={data.cursor} preview={false} more={more} /> :
      <button className="arena-btn my-2" onClick={() => setExpanded(true)}>{ta ? "மேலும் காண்க" : "Show more"}</button>)}
  </div>;
}
