"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Plus, RefreshCw, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import type { SportId } from "@/lib/arena-types";
import type { ExtendedStory as Story } from "@/lib/story-features";
import { useArena } from "../ArenaProvider";
import { useResource } from "./community-client";
import { StoryComposer } from "./stories/StoryComposer";
import { StoryViewer } from "./stories/StoryViewer";

const channels: SportId[] = ["cricket", "football", "volleyball", "basketball", "tennis", "running", "badminton", "athletics"];
type Props = { sport: SportId | "all"; selectSport: (sport: SportId) => void; feedUnavailable?: boolean };

export function StoryBar(props: Props) {
  const { currentUser } = useArena();
  return <StoryStrip key={currentUser?.id ?? "guest"} {...props} />;
}

function StoryStrip({ sport, selectSport, feedUnavailable }: Props) {
  const router = useRouter();
  const strip = useRef<HTMLDivElement>(null);
  const { locale, t, currentUser } = useArena();
  const ta = locale === "ta";
  const { data, error, refresh, loading } = useResource<{ data: Story[] }>("/api/stories");
  const [activeId, setActiveId] = useState<string>();
  const [createOpen, setCreateOpen] = useState(false);
  const groups = useMemo(() => {
    const map = new Map<string, Story[]>();
    for (const story of data?.data ?? []) {
      const group = map.get(story.authorId);
      if (group) group.push(story);
      else map.set(story.authorId, [story]);
    }
    return [...map.values()];
  }, [data]);
  const groupIndex = groups.findIndex(g => g.some(s => s.id === activeId));
  const group = groups[groupIndex];
  const index = group?.findIndex(s => s.id === activeId);

  useEffect(() => {
    const reset = () => { setActiveId(undefined); refresh(); };
    window.addEventListener("arena:connections", reset);
    const expiry = Math.min(...(data?.data ?? []).map(s => Date.parse(s.expiresAt)));
    const timer = Number.isFinite(expiry) ? window.setTimeout(refresh, Math.max(1000, expiry - Date.now() + 100)) : undefined;
    return () => {
      window.removeEventListener("arena:connections", reset);
      window.clearTimeout(timer);
    };
  }, [data, refresh]);

  return <>
    <div className="relative border-b border-line">
      <div ref={strip} className="no-scrollbar flex gap-3 overflow-x-auto px-3 py-5 sm:mr-12 sm:gap-1.5 sm:px-0">
        <button type="button" aria-haspopup="dialog"
          onClick={() => currentUser ? setCreateOpen(true) : router.push(`/${locale}/login?next=/${locale}`)}
          className="flex w-[74px] shrink-0 flex-col items-center gap-1.5">
          <span className="relative grid size-[70px] place-items-center rounded-full bg-soft font-bold">
            {currentUser ? currentUser.avatarInitials : <UserRound size={31} strokeWidth={1.6} />}
            <Plus className="absolute right-0 bottom-0 size-6 rounded-full border-2 border-background bg-action p-0.5 text-white" />
          </span>
          <span className="w-full truncate text-center text-[11px]">{ta ? "ஸ்டோரி" : "Your story"}</span>
        </button>
        {!data && !error ? [0, 1, 2].map(item => (
          <div key={item} className="flex w-16 shrink-0 flex-col items-center gap-1.5 motion-safe:animate-pulse">
            <span className="size-14 rounded-full bg-soft" />
            <span className="h-2.5 w-12 rounded bg-soft" />
          </div>
        )) : groups.map(([first]) => (
          <button key={first.authorId} type="button" onClick={() => setActiveId(first.id)} aria-haspopup="dialog"
            className="flex w-[74px] shrink-0 flex-col items-center gap-1.5">
            <span className="story-ring size-[70px] rounded-full">
              <span className="flex size-full items-center justify-center overflow-hidden rounded-full bg-action text-sm font-bold text-white">
                {first.mediaUrl && !first.video ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={first.mediaUrl} referrerPolicy="no-referrer" alt="" className="size-full object-cover" />
                ) : first.authorInitials || "AR"}
              </span>
            </span>
            <span className="w-full truncate text-center text-[11px]">{first.authorName}</span>
          </button>
        ))}
        {channels.map(id => (
          <button key={id} type="button" className="flex w-[74px] shrink-0 flex-col items-center gap-1.5"
            aria-label={`${t("social.sportFilter")}: ${t(`sports.${id}`)}`} aria-pressed={sport === id} onClick={() => selectSport(id)}>
            <span className={`story-ring size-[70px] rounded-full ${sport === id ? "ring-2 ring-link ring-offset-2 ring-offset-background" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" src={`/sports/${id}.webp`} className="size-full rounded-full object-cover" />
            </span>
            <span className="w-full truncate text-center text-[11px]">{t(`sports.${id}`)}</span>
          </button>
        ))}
      </div>
      <button type="button" aria-label={ta ? "மேலும் காண்க" : "More stories and sports"} className="absolute top-8 right-0 hidden size-11 place-items-center rounded-full bg-background shadow-md sm:grid"
        onClick={() => {
          const row = strip.current;
          if (row) row.scrollTo({ left: row.scrollLeft + row.clientWidth >= row.scrollWidth - 2 ? 0 : row.scrollLeft + row.clientWidth * .8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
        }}><ChevronRight size={18} /></button>
      {error && !feedUnavailable && (
        <div role="status" className="arena-row justify-center px-3 pb-2 text-center text-sm text-muted">
          <span>{ta ? "ஸ்டோரிகளை ஏற்ற முடியவில்லை." : "Couldn’t load stories."}</span>
          <button type="button" disabled={loading} onClick={refresh}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap font-semibold text-link">
            <RefreshCw aria-hidden size={16} className={loading ? "motion-safe:animate-spin" : ""} />
            {t("common.tryAgain")}
          </button>
        </div>
      )}
    </div>
    {createOpen && <StoryComposer close={() => setCreateOpen(false)} refresh={refresh} />}
    {group && <StoryViewer key={activeId} group={group} index={index} refresh={refresh}
      close={() => setActiveId(undefined)}
      next={() => setActiveId(group[index + 1]?.id ?? groups[groupIndex + 1]?.[0].id)}
      previous={() => setActiveId(group[index - 1]?.id ?? groups[groupIndex - 1]?.at(-1)?.id ?? activeId)} />}
  </>;
}
