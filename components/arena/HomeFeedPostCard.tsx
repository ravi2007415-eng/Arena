"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  BadgeCheck,
  Bookmark,
  CalendarDays,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Send,
  X,
} from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { formatLocaleDate, formatLocaleTime, formatRelativeMinutes, pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { SportGlyph } from "./SportGraphics";
import { Avatar, SendPost } from "./People";
import { useAction, write } from "./community-client";
import { Sheet } from "./Sheet";

const VideoPlayer = dynamic(() => import("./VideoPlayer").then(m => m.VideoPlayer));
const Gallery = dynamic(() => import("./Gallery").then(m => m.Gallery));

function LinkedText({ text, locale }: { text: string; locale: string }) {
  return text.split(/((?<![\p{L}\p{M}\d_])(?:#[\p{L}\p{M}\d_]+|@[a-zA-Z0-9_]{3,24}\b))/gu)
    .map((part, index) => index % 2 ? <Link key={index} prefetch={false} className="font-medium text-link hover:underline"
      href={part.startsWith("@") ? `/${locale}/u/${part}` : `/${locale}/explore?q=${encodeURIComponent(part)}`}>{part}</Link> : part);
}

export function HomeFeedPostCard({ post, reel = false }: { post: FeedPost; reel?: boolean }) {
  const {
    currentUser,
    locale,
    t,
    districts,
    supportedPostIds,
    postLikeCounts,
    savedPostIds,
    followedOrganizerIds,
    togglePostReaction,
    toggleSavePost,
    toggleFollowOrganizer,
    loadPostComments,
    submitReport,
    showToast,
    postCommentsById,
  } = useArena();
  const [captionOpen, setCaptionOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [reply, setReply] = useState("");
  const [editing, setEditing] = useState("");
  const { run, busy, ta } = useAction();
  const [heartVisible, setHeartVisible] = useState(false);
  const lastTapAt = useRef(0);
  const heartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const commentInput = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState(false);
  const hasPhoto = post.mediaUrl && !photoError;
  const detailUrl = `/${locale}/post/${encodeURIComponent(post.id)}`;

  const title = pickLocalized(post.title, locale);
  const caption = pickLocalized(post.content, locale);
  const comments = [...post.comments, ...(postCommentsById[post.id] ?? [])];
  const district = districts.find((item) => item.id === post.districtId);
  const locationName = district ? pickLocalized(district.name, locale) : "";
  const liked = supportedPostIds.includes(post.id);
  const likeCount = postLikeCounts[post.id] ?? post.supportCount;
  const saved = savedPostIds.includes(post.id);
  const following = followedOrganizerIds.includes(post.authorId);
  const detailParts = [
    post.date ? formatLocaleDate(post.date, locale) : "",
    post.time ? formatLocaleTime(post.time, locale) : "",
    locationName,
  ].filter(Boolean);
  const shareUrl = typeof window === "undefined"
    ? ""
    : `${window.location.origin}${detailUrl}`;

  useEffect(() => {
    if (!menuOpen) return;
    const clickAway = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        menu.current?.querySelector("button")?.focus();
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", clickAway);
    document.addEventListener("focusin", clickAway);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", clickAway);
      document.removeEventListener("focusin", clickAway);
    };
  }, [menuOpen]);

  useEffect(() => () => {
    if (heartTimer.current) clearTimeout(heartTimer.current);
  }, []);

  useEffect(() => {
    if (commentsOpen) loadPostComments(post.id);
  }, [commentsOpen, loadPostComments, post.id]);

  const published = post.approved && !post.isDraft && !post.archived && !post.scheduled;
  const showLikeHeart = () => {
    if (!published) return;
    if (!liked) togglePostReaction(post.id, likeCount);
    setHeartVisible(true);
    if (heartTimer.current) clearTimeout(heartTimer.current);
    heartTimer.current = setTimeout(() => setHeartVisible(false), 680);
  };

  const handlePosterPointerUp = () => {
    const now = Date.now();
    if (now - lastTapAt.current < 320) showLikeHeart();
    lastTapAt.current = now;
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast({ title: t("social.linkCopied"), variant: "success" });
      setShareOpen(false);
    } catch {
      showToast({ title: t("social.linkCopyFailed"), variant: "error" });
    }
  };

  const commentAction = (body: object, method = "PATCH") => run(async () => {
    await write(`/api/posts/${post.id}/comment`, body, method);
    if (method === "POST" || editing) { setCommentText(""); setEditing(""); setReply(""); }
    loadPostComments(post.id);
  });
  const handleCommentSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = commentText.trim();
    if (value.length < 2) return;
    if (editing) void commentAction({ action: "edit", id: editing, content: value });
    else void commentAction({ content: value, parentId: reply }, "POST");
  };

  return (
    <article id={`post-${post.id}`} className={`min-w-0 bg-background ${reel ? "arena-reel relative isolate h-full snap-start snap-always bg-black text-white sm:rounded-2xl" : ""}`}>
      <header className="flex min-h-[64px] items-center gap-2.5 px-3 py-2 sm:px-0">
        <Avatar person={{ id: post.authorId, displayName: pickLocalized(post.authorName,locale), avatarUrl: post.authorAvatar }}/>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Link className="truncate text-sm font-semibold" href={`/${locale}/u/${post.authorId}`}>{pickLocalized(post.authorName, locale)}</Link>
            {post.authorVerified && (
              <BadgeCheck className="size-4 shrink-0 fill-action text-white" aria-label={t("social.verifiedOrganizer")} />
            )}
          </div>
          <p className="truncate text-xs text-muted">{[locationName, t(`sports.${post.sport}`)].filter(Boolean).join(" · ")}</p>
        </div>
        {post.authorId && post.authorId !== currentUser?.id && (
          <button
            type="button"
            onClick={() => toggleFollowOrganizer(post.authorId)}
            aria-pressed={following}
            className={`min-h-11 rounded-full px-3 text-xs font-semibold ${
              following
                ? "text-[var(--muted)]"
                : "text-link"
            }`}
          >
            {following ? t("social.followingOrganizer") : t("social.followOrganizer")}
          </button>
        )}
        <div className="relative" ref={menu}>
          <button
            type="button"
            aria-label={t("social.morePostActions")}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--foreground)]"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-11 z-30 w-48 rounded-xl border border-line bg-[var(--surface)] p-1 text-foreground shadow-lg">
              {post.authorId === currentUser?.id && <Link href={detailUrl} className="block p-3 text-sm">{ta?"பதிவை நிர்வகி":"Manage post"}</Link>}
              {published && currentUser && currentUser.id !== post.authorId && !location.pathname.includes("/post/") &&
                <button className="min-h-11 w-full px-3 text-left text-sm" onClick={()=>{
                  setMenuOpen(false);
                  window.dispatchEvent(new CustomEvent("arena:hide-post", { detail:post.id }));
                }}>{ta?"விருப்பமில்லை":"Not interested"}</button>}
              <button
                type="button"
                className="min-h-11 w-full px-3 text-left text-sm text-danger"
                onClick={() => {
                  submitReport({
                    targetType: "fixture",
                    fixtureId: post.fixtureId ?? post.id,
                    reason: { en: "Report post", ta: "பதிவு குறித்த புகார்" },
                    notes: title,
                  });
                  setMenuOpen(false);
                }}
              >
                {t("common.report")}
              </button>
            </div>
          )}
        </div>
      </header>

      {(post.gallery?.length ?? 0) > 1 && !reel ? (
        <div className="relative" onPointerUp={event=>{if((event.target as Element).tagName==="IMG") handlePosterPointerUp();}}>
          <Gallery post={post}/>
          {heartVisible && <Heart aria-hidden className="arena-like-burst pointer-events-none absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 fill-white text-white"/>}
        </div>
      ) : post.mediaKind === "video" ? (
        <div className={`relative overflow-hidden bg-black sm:rounded-2xl ${reel ? "h-full" : "aspect-[4/5]"}`}>
          <VideoPlayer post={post} reel={reel} covered={commentsOpen || shareOpen || menuOpen} like={showLikeHeart}/>
          {heartVisible && <Heart aria-hidden className="arena-like-burst pointer-events-none absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 fill-white text-white"/>}
        </div>
      ) : <button
        type="button"
        disabled={!published}
        aria-label={published ? t("social.doubleTapToLike") : title}
        onPointerUp={handlePosterPointerUp}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            showLikeHeart();
          }
        }}
        className={`relative block w-full overflow-hidden bg-black p-0 text-left text-white focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-link sm:rounded-lg ${hasPhoto ? "" : "aspect-[4/5]"}`}
      >
        {hasPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.mediaUrl}
            alt={post.alt || title}
            onError={() => setPhotoError(true)}
            className="max-h-[min(80dvh,720px)] w-full object-contain"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col justify-between overflow-auto bg-cover bg-center p-5 sm:p-7"
            style={{ backgroundImage: "linear-gradient(160deg, #06103e70, #050919ed), url(/sports/stadium.webp)" }}>
            <div className="flex items-start justify-between gap-3">
              <span className="inline-flex min-h-8 items-center gap-2 border border-white/25 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em]">
                <SportGlyph sport={post.sport} className="h-4 w-4" />
                {post.type === "match" ? t("social.matchNotice") : (locale === "ta" ? "படம் கிடைக்கவில்லை" : "Photo unavailable")}
              </span>
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-[#C8102E]" aria-hidden="true" />
            </div>

            <div className="my-auto max-w-[90%] py-6">
              <div className="mb-4 h-1 w-12 bg-amber-300" />
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-200">
                {t(`sports.${post.sport}`)}
              </p>
              <h2 className="mt-3 break-words text-3xl font-extrabold leading-[1.08] sm:text-4xl">
                {title}
              </h2>
              {post.entryFee && (
                <p className="mt-4 inline-flex border border-white/25 px-3 py-1.5 text-sm font-semibold">
                  {pickLocalized(post.entryFee, locale)}
                </p>
              )}
            </div>

            <div className="border-t border-white/25 pt-3 text-sm">
              {detailParts.length > 0 && <p className="font-semibold">{detailParts.join(" · ")}</p>}
              <p className="mt-1 text-xs text-[#C9CEC9]">Arena · Tamil Nadu</p>
            </div>
          </div>
        )}

        {hasPhoto && post.type === "match" && (
          <span className="absolute left-3 top-3 inline-flex min-h-8 items-center gap-2 border border-white/25 bg-[#17191B]/85 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em]">
            <SportGlyph sport={post.sport} className="h-4 w-4" />
            {t("social.matchNotice")}
          </span>
        )}

        {heartVisible && (
          <Heart
            aria-hidden="true"
            className="arena-like-burst pointer-events-none absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 fill-white text-white"
          />
        )}
      </button>}

      <div className="post-meta px-3 pt-1 pb-4 sm:px-0">
        {published ? <div className="-mx-2 flex min-h-12 items-center">
          <button
            type="button"
            onClick={() => togglePostReaction(post.id, likeCount)}
            aria-label={liked ? t("social.unlikeNotice") : t("social.likeNotice")}
            aria-pressed={liked}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full"
          >
            <Heart className={`size-6 ${liked ? "fill-rose-500 text-rose-500" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            aria-label={t("social.comments")}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full"
          >
            <MessageCircle className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            aria-label={t("common.share")}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full"
          >
            <Send className="size-6" />
          </button>
          <button
            type="button"
            onClick={() => toggleSavePost(post.id)}
            aria-label={saved ? t("common.unsave") : t("common.save")}
            aria-pressed={saved}
            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full"
          >
            <Bookmark className={`size-6 ${saved ? "fill-current" : ""}`} />
          </button>
        </div> : (
          <p className="py-2 text-sm font-semibold text-muted">
            {post.archived ? (ta?"காப்பகம்":"Archived") : post.isDraft ? (ta?"வரைவு":"Draft") : post.status === "rejected"
              ? (locale === "ta" ? "நிராகரிக்கப்பட்டது" : "Rejected")
              : post.scheduled && post.approved ? (ta ? "திட்டமிடப்பட்டது" : "Scheduled")
              : (locale === "ta" ? "ஒப்புதலுக்காகக் காத்திருக்கிறது" : "Awaiting approval")}
          </p>
        )}

        {published && <p className="text-sm font-semibold">
          {t("social.likesCount", { count: likeCount })}
        </p>}
        <Link href={detailUrl} className={`mt-1 block text-sm font-bold wrap-anywhere ${reel ? "truncate" : ""}`}>{title}</Link>
        {published && !reel && post.type==="match" && <Link className="mt-1 inline-flex min-h-10 items-center text-sm font-bold text-link" href={`${detailUrl}#match`}>
          {post.result ? `${post.result.home} ${post.result.a} – ${post.result.b} ${post.result.away}` : post.tournament ? (ta?"தொடர் போட்டிப் பதிவு":"Tournament registration") : (ta?"போட்டி விவரங்கள் மற்றும் பதிவு":"Match details & registration")} →
        </Link>}
        {caption !== title && <div className={`mt-1 text-sm leading-relaxed wrap-anywhere ${reel ? "max-h-[14dvh] overflow-y-auto" : ""}`}>
          <span className="mr-1.5 font-semibold">{pickLocalized(post.authorName, locale)}</span>
          <LinkedText locale={locale} text={captionOpen || caption.length <= 120 ? caption : `${caption.slice(0, 120).trimEnd()}…`}/>
          {caption.length > 120 && (
            <button
              type="button"
              onClick={() => setCaptionOpen((open) => !open)}
              className="ml-1 min-h-8 text-[var(--muted)]"
            >
              {captionOpen ? t("social.showLess") : t("social.showMore")}
            </button>
          )}
        </div>}
        {published && !reel && comments.length > 0 && (
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="mt-1 min-h-9 text-left text-sm text-[var(--muted)]"
          >
            {t("social.viewComments", { count: comments.length })}
          </button>
        )}
        {!reel && <><div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
          {post.entryFee && <span>{pickLocalized(post.entryFee, locale)}</span>}
          {locationName && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {locationName}
            </span>
          )}
          {post.date && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatLocaleDate(post.date, locale)}
              {post.time ? ` · ${formatLocaleTime(post.time, locale)}` : ""}
            </span>
          )}
        </div>
        <time dateTime={post.createdAt} className="mt-1 block text-[11px] uppercase tracking-wide text-[var(--muted)]">
          {formatRelativeMinutes(post.createdAt, locale)}
        </time></>}
      </div>

      {commentsOpen && (
        <Sheet title={t("social.comments")} close={()=>setCommentsOpen(false)}>
          <section
            aria-labelledby={`comments-title-${post.id}`}
            className="flex max-h-[88dvh] w-full flex-col px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <div className="mx-auto mb-3 h-1 w-10 bg-[var(--border)]" />
            <div className="flex items-center justify-between">
              <h2 id={`comments-title-${post.id}`} className="text-base font-bold">{t("social.comments")}</h2>
              <button type="button" aria-label={t("common.close")} onClick={() => setCommentsOpen(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-full">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-2 max-h-[55dvh] space-y-4 overflow-y-auto py-2">
              {comments.map((comment) => (
                <div key={comment.id} className="flex gap-3 text-sm">
                  <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-action text-[10px] font-bold text-white">
                    {comment.authorInitials}
                  </span>
                  <div className="min-w-0 flex-1 wrap-anywhere pt-1 leading-relaxed">
                    {comment.parentId && <p className="border-l-2 border-line pl-2 text-xs text-muted">↳ {pickLocalized(comments.find(c=>c.id===comment.parentId)?.content,locale).slice(0,60) || (ta?"பதில்":"Reply")}</p>}
                    <span className="mr-1.5 font-semibold">{pickLocalized(comment.authorName, locale)}</span>
                    <LinkedText locale={locale} text={pickLocalized(comment.content, locale)}/>
                    {currentUser && <div className="arena-row text-xs font-bold text-muted">
                      <button disabled={busy} className="min-h-10" aria-pressed={!!comment.liked} onClick={()=>commentAction({id:comment.id,liked:!comment.liked})}>{comment.liked?"♥":"♡"} {comment.likes??0}</button>
                      <button className="min-h-10" onClick={()=>{setReply(comment.id);setEditing("");setCommentText("");commentInput.current?.focus();}}>{ta?"பதில்":"Reply"}</button>
                      {comment.authorId===currentUser.id && <button className="min-h-10" onClick={()=>{setEditing(comment.id);setReply("");setCommentText(pickLocalized(comment.content,locale));commentInput.current?.focus();}}>{ta?"திருத்து":"Edit"}</button>}
                      {[post.authorId,comment.authorId].includes(currentUser.id) && <button className="min-h-10 text-danger" disabled={busy} onClick={()=>commentAction({action:"delete",id:comment.id})}>{ta?"நீக்கு":"Delete"}</button>}
                    </div>}
                  </div>
                </div>
              ))}
              {comments.length === 0 && <p className="py-8 text-center text-sm text-[var(--muted)]">{t("social.noCommentsYet")}</p>}
            </div>
            {(reply || editing) && <button className="text-sm text-link" onClick={()=>{setEditing("");setReply("");setCommentText("");}}>{editing?(ta?"திருத்தம்":"Editing"):(ta?"பதில்":"Replying")} ×</button>}
            {currentUser ? <form onSubmit={handleCommentSubmit} className="mt-2 flex items-center gap-2 border-t border-[var(--border)] pt-3">
                <input
                  ref={commentInput}
                  maxLength={500}
                  value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                aria-label={t("social.writeComment")}
                placeholder={t("social.writeComment")}
                className="h-11 min-w-0 flex-1 rounded-full border border-line bg-background px-4 text-sm focus:border-link"
              />
              <button type="submit" disabled={busy || commentText.trim().length < 2} className="inline-flex h-11 min-w-11 items-center justify-center rounded-full bg-action px-4 text-sm font-semibold text-white disabled:opacity-45">
                {t("social.postComment")}
              </button>
            </form> : <Link className="arena-btn" href={`/${locale}/profile?next=${detailUrl}`} onClick={()=>setCommentsOpen(false)}>{ta?"கருத்திட உள்நுழையவும்":"Sign in to comment"}</Link>}
          </section>
        </Sheet>
      )}

      {shareOpen && (
        <Sheet title={t("common.share")} close={()=>setShareOpen(false)}>
          <section
            aria-labelledby={`share-title-${post.id}`}
            className="w-full max-w-[470px] border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3"
          >
            <div className="mx-auto mb-3 h-1 w-10 bg-[var(--border)]" />
            <div className="flex items-center justify-between">
              <h2 id={`share-title-${post.id}`} className="text-base font-bold">{t("common.share")}</h2>
              <button type="button" aria-label={t("common.close")} onClick={() => setShareOpen(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-full">
                <X className="h-5 w-5" />
              </button>
            </div>
            {currentUser && <SendPost id={post.id} close={()=>setShareOpen(false)}/>}
            {typeof navigator.share === "function" && <button className="arena-btn w-full" onClick={()=>navigator.share({title,url:shareUrl}).catch(()=>undefined)}>{ta?"பிற செயலிகளில் பகிர்":"Share to other apps"}</button>}
            <div className="mt-3 grid grid-cols-2 gap-3">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${title} ${shareUrl}`)}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => setShareOpen(false)}
                className="flex min-h-12 items-center justify-center gap-2 border border-[var(--border)] text-sm font-semibold"
              >
                <Send className="h-4 w-4" />
                WhatsApp
              </a>
              <button type="button" onClick={handleCopyLink} className="flex min-h-12 items-center justify-center gap-2 border border-[var(--border)] text-sm font-semibold">
                {t("social.copyLink")}
              </button>
            </div>
          </section>
        </Sheet>
      )}
    </article>
  );
}
