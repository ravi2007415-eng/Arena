"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Eye, Pause, Play, Send, Star, X } from "lucide-react";
import { formatRelativeMinutes } from "@/lib/i18n";
import { storyMessage, type ExtendedStory, type StoryPoll } from "@/lib/story-features";
import { useArena } from "../../ArenaProvider";
import { write, type Person } from "../community-client";
import { StoryFrame, useStoryDialog } from "./StoryFrame";

const SEEN_KEY = "arena_seen_stories_v1";
const STORY_DURATION_MS = 5000;

interface Props {
  group: ExtendedStory[];
  index: number;
  close: () => void;
  next: () => void;
  previous: () => void;
  refresh: () => void;
  archive?: boolean;
}

function rememberSeen(id: string) {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const ids = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
    localStorage.setItem(SEEN_KEY, JSON.stringify([...ids.filter(item => item !== id), id].slice(-200)));
  } catch {
    // Unreadable browser storage does not block viewing stories.
  }
}

export function StoryViewer({ group, index, close, next, previous, refresh, archive = false }: Props) {
  const { currentUser, locale, showToast, t } = useArena();
  const ta = locale === "ta";
  const dialog = useStoryDialog();
  const story = group[Math.min(Math.max(index, 0), group.length - 1)];
  const [paused, setPaused] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [poll, setPoll] = useState<StoryPoll | undefined>(story?.poll);
  const [voting, setVoting] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [viewers, setViewers] = useState<Person[]>();
  const [highlight, setHighlight] = useState(!!story?.highlight);
  const [loadingViewers, setLoadingViewers] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const remaining = useRef(STORY_DURATION_MS);
  const owner = !!currentUser && story?.authorId === currentUser.id;

  useEffect(() => {
    const pauseWhenHidden = () => { if (document.hidden) setPaused(true); };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => document.removeEventListener("visibilitychange", pauseWhenHidden);
  }, []);

  // The parent remounts this component for each active story id, so state initializers
  // already belong to the current story; this effect only performs external side effects.
  useEffect(() => {
    if (!story) return;
    rememberSeen(story.id);
    if (currentUser && !owner && !archive) {
      void fetch(`/api/stories/${encodeURIComponent(story.id)}/view`, { method: "POST" }).catch(() => undefined);
    }
  }, [story, currentUser, owner, archive]);

  useEffect(() => {
    if (!story || mediaError) return;
    if (story.video) {
      const node = video.current;
      if (paused) node?.pause();
      else void node?.play().catch(() => setPaused(true));
      return;
    }
    if (paused) return;
    const start = performance.now();
    const timer = window.setTimeout(next, remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - start));
    };
  }, [story, paused, next, mediaError]);

  useEffect(() => {
    if (!story) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.tagName === "VIDEO" || target?.isContentEditable;
      if (typing && event.key !== "Escape") return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        previous();
      } else if (event.key === " " && !typing && target?.tagName !== "BUTTON") {
        event.preventDefault();
        setPaused(value => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [story, close, next, previous]);

  if (!story) return null;
  const isLast = index >= group.length - 1;
  const hasMedia = !!story.mediaUrl;
  const promptText = story.poll?.question ?? story.question;
  const frameText = story.text && story.text !== promptText ? story.text : undefined;
  const replyCode = (error: unknown) => {
    const code = error instanceof Error ? error.message : "";
    if (code === "401") return t("common.signInRequired");
    if (code === "429") return ta ? "சிறிது நேரம் கழித்து முயலவும்." : "Please wait a minute and try again.";
    if (code === "403") return ta ? "இந்தச் செயலைச் செய்ய முடியாது." : "This action isn’t allowed.";
    return t("common.tryAgain");
  };

  async function vote(choice: number) {
    if (voting || !poll || !story) return;
    if (!story.canInteract) {
      showToast({ title: currentUser ? (ta ? "இந்த வாக்கெடுப்பில் வாக்களிக்க முடியாது." : "You can’t vote in this poll.") : t("common.signInRequired"), variant: "info" });
      return;
    }
    setVoting(true);
    setPaused(true);
    try {
      const result = await write<{ ok: boolean; poll: StoryPoll }>(`/api/stories/${encodeURIComponent(story.id)}/vote`, { choice });
      setPoll(result.poll);
    } catch (error) {
      showToast({ title: replyCode(error), variant: "error" });
    } finally {
      setVoting(false);
    }
  }

  async function sendReply(event: FormEvent) {
    event.preventDefault();
    const value = reply.trim();
    if (!value || sending || !story) return;
    setSending(true);
    try {
      const thread = await write<{ ok: boolean; data: { id: string } }>("/api/messages/conversations", { targetId: story.authorId });
      await write(`/api/messages/conversations/${encodeURIComponent(thread.data.id)}`, { text: storyMessage(story, value, ta) });
      setReply("");
      showToast({
        title: story.question ? (ta ? "பதில் அனுப்பப்பட்டது." : "Answer sent.") : (ta ? "செய்தி அனுப்பப்பட்டது." : "Message sent."),
        variant: "success",
      });
    } catch (error) {
      showToast({ title: replyCode(error), variant: "error" });
    } finally {
      setSending(false);
    }
  }

  async function loadViewers() {
    if (loadingViewers || !story) return;
    if (viewers) {
      setViewers(undefined);
      return;
    }
    setLoadingViewers(true);
    setPaused(true);
    try {
      const result = await write<{ ok: boolean; viewers: Person[]; highlight: boolean }>("/api/stories", { id: story.id }, "PATCH");
      setViewers(result.viewers);
    } catch (error) {
      showToast({ title: replyCode(error), variant: "error" });
    } finally {
      setLoadingViewers(false);
    }
  }

  async function toggleHighlight() {
    if (!story) return;
    setLoadingViewers(true);
    try {
      const result = await write<{ ok: boolean; highlight: boolean }>("/api/stories", { id: story.id, highlight: !highlight }, "PATCH");
      setHighlight(result.highlight);
      refresh();
    } catch (error) {
      showToast({ title: replyCode(error), variant: "error" });
    } finally {
      setLoadingViewers(false);
    }
  }

  const total = poll ? poll.counts.reduce((sum, count) => sum + count, 0) : 0;
  const showResults = !!poll && (poll.myVote !== null || owner || !story.canInteract);

  return (
    <dialog ref={dialog} aria-label={ta ? "ஸ்டோரி" : "Story"} aria-modal="true"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
      className="m-auto h-dvh max-h-dvh w-full max-w-[470px] bg-[#0B0C0C] p-0 text-white backdrop:bg-black/80 sm:h-[min(94dvh,840px)] sm:rounded-2xl">
      <div className="flex h-full min-h-0 flex-col px-2 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex gap-1" aria-hidden="true">
          {group.map((item, i) => (
            <span key={item.id} className="h-0.5 flex-1 overflow-hidden rounded bg-white/30">
              {i < index ? <span className="block h-full w-full bg-white" /> :
                i === index ? (item.video ? <span className="block h-full bg-white transition-[width] duration-200" style={{ width: `${progress}%` }} /> :
                  <span className="arena-story-progress block h-full bg-white"
                    style={{ animationPlayState: paused || mediaError ? "paused" : "running" }} />) : null}
            </span>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-action text-[10px] font-bold text-white">
            {story.authorInitials || "AR"}
          </span>
          <span className="truncate text-sm font-semibold">{story.authorName}</span>
          <span className="shrink-0 text-xs text-white/65">{formatRelativeMinutes(story.createdAt, locale)}</span>
          {archive && <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[11px]">{ta ? "காப்பகம்" : "Archive"}</span>}
          <button type="button" aria-label={paused ? (ta ? "தொடரவும்" : "Play story") : (ta ? "இடைநிறுத்து" : "Pause story")}
            onClick={() => setPaused(value => !value)} className="ml-auto grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10">
            {paused ? <Play size={18} /> : <Pause size={18} />}
          </button>
          <button type="button" aria-label={t("common.close")} onClick={close}
            className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10">
            <X size={20} />
          </button>
        </div>

        <div className="relative mt-2 min-h-0 flex-1 overflow-hidden rounded-xl">
          <StoryFrame style={story.style} text={frameText} media={hasMedia} video={story.video}>
            {hasMedia && !mediaError && (story.video ? (
              <video ref={video} key={story.id} src={story.mediaUrl} controls playsInline muted
                onPause={event => { if (!event.currentTarget.ended) setPaused(true); }}
                onPlay={() => setPaused(false)}
                onEnded={next}
                onTimeUpdate={event => {
                  const node = event.currentTarget;
                  if (Number.isFinite(node.duration) && node.duration > 0) setProgress(Math.min(100, (node.currentTime / node.duration) * 100));
                }}
                onError={() => setMediaError(true)} className="size-full object-contain" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={story.mediaUrl} alt={story.text || ""} onError={() => setMediaError(true)} className="size-full object-contain" />
            ))}
            {mediaError && (
              <div className="relative z-20 flex size-full flex-col items-center justify-center gap-2 bg-soft p-6 text-center text-sm text-foreground">
                <p role="alert">{ta ? "மீடியாவை ஏற்ற முடியவில்லை." : "This media couldn’t be loaded."}</p>
                <button type="button" className="arena-btn" onClick={() => setMediaError(false)}>{t("common.tryAgain")}</button>
              </div>
            )}

            {story.poll && poll && (
              <div className={`absolute inset-x-3 z-10 overflow-y-auto rounded-2xl bg-background p-3 text-foreground shadow-xl ${hasMedia ? "bottom-16 max-h-[calc(100%-5rem)]" : "inset-y-0 m-auto h-fit max-h-full max-w-sm"}`}>
                <p className="mb-2 text-center text-sm font-bold wrap-anywhere">{poll.question}</p>
                <div className="space-y-2">
                  {poll.options.map((option, choice) => {
                    const count = poll.counts[choice] ?? 0;
                    const percent = total ? Math.round((count / total) * 100) : 0;
                    const mine = poll.myVote === choice;
                    return (
                      <button key={choice} type="button" disabled={voting || !story.canInteract || (poll.quiz && poll.myVote !== null)} onClick={() => void vote(choice)}
                        aria-pressed={mine}
                        className="relative block min-h-11 w-full overflow-hidden rounded-xl border border-black/10 bg-soft px-3 py-2 text-left text-sm font-medium disabled:cursor-default">
                        {showResults && <span aria-hidden="true" className={`absolute inset-y-0 left-0 ${mine ? "bg-action/25" : "bg-black/10"}`} style={{ width: `${percent}%` }} />}
                        <span className="relative flex items-center justify-between gap-2">
                          <span className="wrap-anywhere">{option}</span>
                          {showResults && <span className="shrink-0 tabular-nums">{percent}%</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-center text-xs text-muted">
                  {total ? `${total} ${ta ? "வாக்குகள்" : total === 1 ? "vote" : "votes"}` : (ta ? "முதல் வாக்கை அளியுங்கள்" : "Be the first to vote")}
                  {poll.quiz ? <span role="status">{poll.answer === undefined ? (ta ? "வினாடி வினா · ஒரு முயற்சி" : "Quiz · one attempt") :
                    ` · ${poll.answer === poll.myVote ? "✓ " : ""}${ta ? "சரியான பதில்" : "Correct answer"}: ${poll.options[poll.answer]}`}</span>
                    : showResults && poll.myVote !== null ? ` · ${ta ? "உங்கள் தேர்வு" : "Your pick"} ✓` : ""}
                </p>
              </div>
            )}

            {story.question && (
              <div className={`absolute inset-x-3 z-10 max-h-[90%] overflow-y-auto rounded-2xl bg-background p-3 text-center text-foreground shadow-xl ${hasMedia ? "top-4" : "inset-y-0 m-auto h-fit max-w-sm"}`}>
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">{ta ? "கேள்வி" : "Question"}</p>
                <p className="mt-1 text-base font-bold wrap-anywhere">{story.question}</p>
                <p className="mt-1 text-xs text-muted">{ta ? "உங்கள் பதிலை கீழே அனுப்புங்கள்." : "Send your answer below."}</p>
              </div>
            )}
          </StoryFrame>

          <button type="button" aria-label={ta ? "முந்தையது" : "Previous story"} onClick={previous}
            className={`absolute top-0 left-0 z-[1] w-1/3 ${story.video ? "bottom-16" : "bottom-0"}`} />
          <button type="button" aria-label={isLast ? (ta ? "மூடு" : "Finish stories") : (ta ? "அடுத்தது" : "Next story")} onClick={next}
            className={`absolute top-0 right-0 z-[1] w-2/3 ${story.video ? "bottom-16" : "bottom-0"}`} />
        </div>

        {owner ? (
          <div className="mt-2 space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <button type="button" disabled={loadingViewers} onClick={() => void loadViewers()} aria-expanded={!!viewers}
                className="arena-btn flex-1 justify-center border-white/20 bg-white/10 text-white">
                <Eye size={16} />{ta ? "பார்த்தவர்கள்" : "Viewers"}{viewers ? ` ${viewers.length}` : ""}
              </button>
              <button type="button" disabled={loadingViewers} onClick={() => void toggleHighlight()} aria-pressed={highlight}
                className={`arena-btn flex-1 justify-center border-white/20 text-white ${highlight ? "bg-action" : "bg-white/10"}`}>
                <Star size={16} fill={highlight ? "currentColor" : "none"} />
                {highlight ? "★ " : ""}{ta ? "சிறப்புத் தொகுப்பு" : "Highlight"}
              </button>
            </div>
            {viewers && (
              <div className="max-h-28 overflow-auto rounded-xl bg-white/10 p-2">
                {viewers.length ? viewers.map(person => (
                  <p key={person.id} className="py-1 text-sm wrap-anywhere">{person.displayName}</p>
                )) : <p className="text-white/70">{ta ? "இன்னும் யாரும் பார்க்கவில்லை." : "No viewers yet."}</p>}
              </div>
            )}
          </div>
        ) : story.canInteract && !archive ? (
          <form onSubmit={sendReply} className="mt-2 flex items-center gap-2">
            <input onFocus={() => setPaused(true)} value={reply} onChange={event => setReply(event.target.value)} maxLength={500}
              aria-label={story.question ? (ta ? "உங்கள் பதில்" : "Your answer") : (ta ? "செய்தி" : "Message")}
              placeholder={story.question ? (ta ? "உங்கள் பதிலை எழுதுங்கள்…" : "Type your answer…") :
                story.poll ? (ta ? "வாக்கெடுப்பு குறித்து செய்தி…" : "Message about this poll…") :
                (ta ? "பதில் அனுப்புங்கள்…" : "Send a message…")}
              className="min-h-11 min-w-0 flex-1 rounded-full border border-white/25 bg-white/10 px-4 text-sm text-white placeholder:text-white/60" />
            <button type="submit" disabled={sending || !reply.trim()} aria-label={ta ? "அனுப்பு" : "Send"}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-action text-white disabled:opacity-45">
              <Send size={18} />
            </button>
          </form>
        ) : !currentUser && !archive && story.authorId && (
          <p className="mt-2 text-center text-xs text-white/70">{ta ? "பதிலளிக்க உள்நுழையவும்." : "Sign in to reply to stories."}</p>
        )}
      </div>
    </dialog>
  );
}
