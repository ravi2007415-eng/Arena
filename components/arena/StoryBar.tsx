"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronRight, Plus, UserRound, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { SportId, Story } from "@/lib/arena-types";
import { formatRelativeMinutes } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { upload, useAction, write, type Person } from "./community-client";
import { MEDIA_TYPES } from "@/lib/post-media";

const SEEN_KEY = "arena_seen_stories_v1";
const STORY_DURATION_MS = 5000;

interface StoryGroup {
  authorId: string;
  authorName: string;
  authorInitials: string;
  stories: Story[];
}

const channels: SportId[] = ["cricket", "football", "volleyball", "basketball", "tennis", "running", "badminton", "athletics"];

export function StoryBar({ sport, selectSport }: { sport: SportId | "all"; selectSport: (sport: SportId) => void }) {
  const router = useRouter();
  const strip = useRef<HTMLDivElement>(null);
  const { locale, t, currentUser, showToast } = useArena();
  const ta = locale === "ta";
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewerGroup, setViewerGroup] = useState<number | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [storyText, setStoryText] = useState("");
  const [storyMedia, setStoryMedia] = useState("");
  const [file, setFile] = useState<File>();
  const [viewers,setViewers] = useState<Person[]>();
  const {run} = useAction();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/stories", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load stories");
        const payload = (await response.json()) as { data?: Story[] };
        if (active) setStories(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(() => undefined)
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const groups = useMemo<StoryGroup[]>(() => {
    const map = new Map<string, StoryGroup>();
    for (const story of stories) {
      const existing = map.get(story.authorId);
      if (existing) {
        existing.stories.push(story);
      } else {
        map.set(story.authorId, {
          authorId: story.authorId,
          authorName: story.authorName,
          authorInitials: story.authorInitials,
          stories: [story],
        });
      }
    }
    return [...map.values()];
  }, [stories]);

  const activeGroup = viewerGroup !== null ? groups[viewerGroup] : undefined;
  const activeStory = activeGroup?.stories[viewerIndex];

  const goNext = useCallback(() => {
    if (viewerGroup === null) return;
    const group = groups[viewerGroup];
    if (!group) {
      setViewerGroup(null);
      return;
    }
    if (viewerIndex + 1 < group.stories.length) {
      setViewerIndex(viewerIndex + 1);
    } else if (viewerGroup + 1 < groups.length) {
      setViewerGroup(viewerGroup + 1);
      setViewerIndex(0);
    } else {
      setViewerGroup(null);
      setViewerIndex(0);
    }
  }, [groups, viewerGroup, viewerIndex]);

  const goPrev = useCallback(() => {
    if (viewerGroup === null) return;
    if (viewerIndex > 0) {
      setViewerIndex(viewerIndex - 1);
    } else if (viewerGroup > 0) {
      const previous = viewerGroup - 1;
      setViewerGroup(previous);
      setViewerIndex(Math.max(0, groups[previous].stories.length - 1));
    }
  }, [groups, viewerGroup, viewerIndex]);

  useEffect(() => {
    if (viewerGroup === null || viewers || activeStory?.video) return;
    const timer = setTimeout(goNext, STORY_DURATION_MS);
    return () => clearTimeout(timer);
  }, [viewerGroup, viewerIndex, goNext, viewers, activeStory?.video]);

  useEffect(() => {
    if (!activeStory) return;
    try {
      const raw = localStorage.getItem(SEEN_KEY);
      const ids = raw ? (JSON.parse(raw) as unknown) : [];
      const list = Array.isArray(ids) ? ids.filter((item): item is string => typeof item === "string") : [];
      if (!list.includes(activeStory.id)) {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...list, activeStory.id]));
      }
    } catch {
      // Ignore unreadable local storage.
    }
    if (currentUser && activeStory.authorId !== currentUser.id) {
      void fetch(`/api/stories/${encodeURIComponent(activeStory.id)}/view`, { method: "POST" }).catch(() => undefined);
    }
  }, [activeStory, currentUser]);

  useEffect(() => {
    if (viewerGroup === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setViewerGroup(null);
        setViewerIndex(0);
      } else if (event.key === "ArrowRight") {
        goNext();
      } else if (event.key === "ArrowLeft") {
        goPrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewerGroup, goNext, goPrev]);

  const openGroup = (index: number) => {
    setViewers(undefined);
    setViewerGroup(index);
    setViewerIndex(0);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser) {
      showToast({ title: t("common.signInRequired"), variant: "info" });
      return;
    }
    const text = storyText.trim();
    const mediaUrl = storyMedia.trim();
    if (!text && !mediaUrl && !file) return;
    setSubmitting(true);
    try {
      const response = await fetch("/api/stories", {
        method: "POST",
        headers: file ? undefined : { "Content-Type": "application/json" },
        body: file ? upload(file,{text}) : JSON.stringify({ text: text || undefined, mediaUrl: mediaUrl || undefined }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; data?: Story }
        | null;
      if (!response.ok || !payload?.ok || !payload.data) {
        showToast({ title: ta ? t("common.tryAgain") : (payload?.error ?? t("common.tryAgain")), variant: "error" });
        return;
      }
      setStories((list) => [...list, payload.data as Story]);
      setStoryText("");
      setStoryMedia("");
      setFile(undefined);
      setCreateOpen(false);
      showToast({ title: ta ? "ஸ்டோரி பகிரப்பட்டது." : "Story shared.", variant: "success" });
    } catch {
      showToast({ title: t("common.tryAgain"), variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="relative border-b border-line">
      <div ref={strip} className="no-scrollbar flex gap-3 overflow-x-auto px-3 py-5 sm:px-0">
        <button
          type="button"
          onClick={() => currentUser ? setCreateOpen(true) : router.push(`/${locale}/login?next=/${locale}`)}
          className="flex w-[74px] shrink-0 flex-col items-center gap-1.5"
        >
          <span className="relative grid size-[70px] place-items-center rounded-full bg-soft font-bold">
            {currentUser ? currentUser.avatarInitials : <UserRound size={31} strokeWidth={1.6} />}
            <Plus className="absolute right-0 bottom-0 size-6 rounded-full border-2 border-background bg-action p-0.5 text-white" />
          </span>
          <span className="w-full truncate text-center text-[11px]">
            {ta ? "ஸ்டோரி" : "Your story"}
          </span>
        </button>

        {loading
          ? [0, 1, 2].map((item) => (
              <div key={item} className="flex w-16 shrink-0 animate-pulse flex-col items-center gap-1.5">
                <span className="h-14 w-14 rounded-full bg-[var(--surface-elevated)]" />
                <span className="h-2.5 w-12 rounded bg-[var(--surface-elevated)]" />
              </div>
            ))
          : groups.map((group, index) => {
              return (
                <button
                  key={group.authorId}
                  type="button"
                  onClick={() => openGroup(index)}
                  className="flex w-[74px] shrink-0 flex-col items-center gap-1.5"
                >
                  <span className="story-ring size-[70px] rounded-full">
                    <span className="flex size-full items-center justify-center overflow-hidden rounded-full bg-action text-sm font-bold text-white">
                      {group.stories[0]?.mediaUrl && !group.stories[0].video ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={group.stories[0].mediaUrl} alt="" className="size-full object-cover" />
                      ) : group.authorInitials || "AR"}
                    </span>
                  </span>
                  <span className="w-full truncate text-center text-[11px]">{group.authorName}</span>
                </button>
              );
            })}
        {!loading && channels.map(id => (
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
      <button type="button" aria-label={ta ? "மேலும் காண்க" : "More stories and sports"} className="absolute top-10 right-0 hidden size-8 place-items-center rounded-full bg-background shadow-md sm:grid"
        onClick={() => {
          const row = strip.current;
          if (row) row.scrollTo({ left: row.scrollLeft + row.clientWidth >= row.scrollWidth - 2 ? 0 : row.scrollLeft + row.clientWidth * .8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
        }}><ChevronRight size={18} /></button>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#17191B]/65" onMouseDown={() => setCreateOpen(false)}>
          <form
            onSubmit={handleCreate}
            onMouseDown={(event) => event.stopPropagation()}
            className="w-full max-w-[470px] border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3"
          >
            <div className="mx-auto mb-3 h-1 w-10 bg-[var(--border)]" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{ta ? "ஸ்டோரி பகிர்" : "Share a story"}</h2>
              <button type="button" aria-label={t("common.close")} onClick={() => setCreateOpen(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-full">
                <X className="h-5 w-5" />
              </button>
            </div>
            <textarea
              rows={3}
              maxLength={300}
              value={storyText}
              onChange={(event) => setStoryText(event.target.value)}
              placeholder={ta ? "என்ன நடக்கிறது?" : "What's happening?"}
              className="mt-2 w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm"
            />
            <label className="block pt-2 text-xs">{t("social.mediaHint")}
              <input type="file" accept={MEDIA_TYPES.join(",")} className="arena-field" onChange={e=>setFile(e.target.files?.[0])}/>
            </label>
            <input
              type="url"
              disabled={!!file}
              inputMode="url"
              value={storyMedia}
              onChange={(event) => setStoryMedia(event.target.value)}
              placeholder={ta ? "படம் URL (விருப்பம்)" : "Image URL (optional)"}
              className="mt-2 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
            <button
              type="submit"
              disabled={submitting || (!storyText.trim() && !storyMedia.trim() && !file)}
              className="mt-3 min-h-11 w-full rounded-lg bg-action px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {submitting ? (ta ? "பகிர்கிறது…" : "Sharing…") : (ta ? "ஸ்டோரி பகிர்" : "Share story")}
            </button>
          </form>
        </div>
      )}

      {activeGroup && activeStory && (
        <div className="fixed inset-0 z-[80] flex flex-col bg-[#0B0C0C] text-white" role="dialog" aria-modal="true" aria-label={ta ? "ஸ்டோரி" : "Story"}>
          <div className="mx-auto flex min-h-0 w-full max-w-[470px] flex-1 flex-col px-2 pb-3 pt-2">
            <div className="flex gap-1" aria-hidden="true">
              {activeGroup.stories.map((story, index) => (
                <span key={story.id} className="h-0.5 flex-1 overflow-hidden rounded bg-white/30">
                  <span
                    className={index === viewerIndex ? "arena-story-progress block h-full bg-white" : "block h-full bg-white"}
                    style={{ width: index < viewerIndex ? "100%" : index > viewerIndex ? "0%" : undefined }}
                  />
                </span>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action text-[10px] font-bold text-white">
                {activeGroup.authorInitials || "AR"}
              </span>
              <span className="truncate text-sm font-semibold">{activeGroup.authorName}</span>
              <span className="shrink-0 text-xs text-white/60">{formatRelativeMinutes(activeStory.createdAt, locale)}</span>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={() => { setViewerGroup(null); setViewerIndex(0); }}
                className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative mt-2 min-h-0 flex-1 overflow-hidden rounded-lg">
              {activeStory.video ? <video key={activeStory.id} controls playsInline autoPlay muted onEnded={goNext} className="size-full object-contain" src={activeStory.mediaUrl}/> : activeStory.mediaUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={activeStory.mediaUrl} alt="" className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-action to-[#0B0C0C] p-6 text-center text-xl font-semibold leading-snug">
                  {activeStory.text}
                </div>
              )}
              {activeStory.mediaUrl && activeStory.text && (
                <p className="absolute inset-x-0 bottom-0 bg-black/55 p-3 text-sm">{activeStory.text}</p>
              )}
              <button type="button" aria-label={ta ? "முந்தையது" : "Previous story"} onClick={()=>{setViewers(undefined);goPrev();}} className="absolute top-0 bottom-16 left-0 w-1/3" />
              <button type="button" aria-label={ta ? "அடுத்தது" : "Next story"} onClick={()=>{setViewers(undefined);goNext();}} className="absolute top-0 bottom-16 right-0 w-2/3" />
            </div>
            {activeStory.authorId === currentUser?.id && <div className="text-sm">
              <div className="arena-row justify-between">
                <button className="min-h-11" onClick={()=>viewers ? setViewers(undefined) : run(async()=>{
                  const res=await write<{viewers:Person[]}>("/api/stories",{id:activeStory.id},"PATCH");setViewers(res.viewers);
                })}>{ta?"பார்த்தவர்கள்":"Viewers"} {viewers?.length}</button>
                <button className="min-h-11" onClick={()=>run(async()=>{
                  const res=await write<{highlight:boolean}>("/api/stories",{id:activeStory.id,highlight:!activeStory.highlight},"PATCH");
                  setStories(items=>items.map(s=>s.id===activeStory.id?{...s,highlight:res.highlight}:s));
                })}>{activeStory.highlight?"★":"☆"} {ta?"சிறப்புத் தொகுப்பு":"Highlight"}</button>
              </div>
              {viewers && <div className="max-h-32 overflow-auto">{viewers.map(p=><p key={p.id}>{p.displayName}</p>)}</div>}
            </div>}
          </div>
        </div>
      )}
    </>
  );
}
