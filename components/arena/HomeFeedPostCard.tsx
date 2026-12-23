"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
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

export function HomeFeedPostCard({ post }: { post: FeedPost }) {
  const {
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
    addPostComment,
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
  const [heartVisible, setHeartVisible] = useState(false);
  const lastTapAt = useRef(0);
  const heartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    : `${window.location.origin}${window.location.pathname}#post-${encodeURIComponent(post.id)}`;

  useEffect(() => () => {
    if (heartTimer.current) clearTimeout(heartTimer.current);
  }, []);

  useEffect(() => {
    if (commentsOpen) loadPostComments(post.id);
  }, [commentsOpen, loadPostComments, post.id]);

  const showLikeHeart = () => {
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

  const handleCommentSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = commentText.trim();
    if (value.length < 2) return;
    addPostComment(post.id, value);
    setCommentText("");
  };

  return (
    <article id={`post-${post.id}`} className="min-w-0 bg-[var(--background)]">
      <header className="flex min-h-[68px] items-center gap-3 px-3 py-2.5">
        <div
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1F5C42] text-xs font-bold text-[#F4F1EA]"
        >
          {post.authorInitials || "AR"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{pickLocalized(post.authorName, locale)}</span>
            {post.authorVerified && (
              <BadgeCheck className="h-4 w-4 shrink-0 fill-[#1F5C42] text-[var(--background)]" aria-label={t("social.verifiedOrganizer")} />
            )}
          </div>
          <p className="truncate text-xs text-[var(--muted)]">{locationName}</p>
        </div>
        {post.authorId !== "" && (
          <button
            type="button"
            onClick={() => toggleFollowOrganizer(post.authorId)}
            aria-pressed={following}
            className={`min-h-11 rounded-full px-3 text-xs font-semibold ${
              following
                ? "text-[var(--muted)]"
                : "bg-[#1F5C42] text-[#F4F1EA]"
            }`}
          >
            {following ? t("social.followingOrganizer") : t("social.followOrganizer")}
          </button>
        )}
        <div className="relative">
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
            <div className="absolute right-0 top-11 z-30 w-44 border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg">
              <button
                type="button"
                className="min-h-11 w-full px-3 text-left text-sm text-[#C8102E]"
                onClick={() => {
                  submitReport({
                    targetType: "fixture",
                    fixtureId: post.fixtureId ?? post.id,
                    reason: { en: "Incorrect match notice", ta: "தவறான போட்டி அறிவிப்பு" },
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

      <button
        type="button"
        aria-label={t("social.doubleTapToLike")}
        onPointerUp={handlePosterPointerUp}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            showLikeHeart();
          }
        }}
        className="relative aspect-[4/5] w-full touch-manipulation overflow-hidden border-0 bg-[#17191B] p-0 text-left text-[#F4F1EA] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2FB373]"
      >
        {post.mediaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.mediaUrl}
            alt={title}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col justify-between p-5 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <span className="inline-flex min-h-8 items-center gap-2 border border-white/25 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em]">
                <SportGlyph sport={post.sport} className="h-4 w-4" />
                {t("social.matchNotice")}
              </span>
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-[#C8102E]" aria-hidden="true" />
            </div>

            <div className="my-auto max-w-[90%] py-6">
              <div className="mb-4 h-1 w-12 bg-[#2FB373]" />
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#A9D7BC]">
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

        {post.mediaUrl && (
          <span className="absolute left-3 top-3 inline-flex min-h-8 items-center gap-2 border border-white/25 bg-[#17191B]/85 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em]">
            <SportGlyph sport={post.sport} className="h-4 w-4" />
            {t("social.matchNotice")}
          </span>
        )}

        {heartVisible && (
          <Heart
            aria-hidden="true"
            className="arena-like-burst pointer-events-none absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 fill-[#F4F1EA] text-[#F4F1EA]"
          />
        )}
      </button>

      <div className="px-3 pb-4 pt-2">
        <div className="flex min-h-12 items-center gap-1">
          <button
            type="button"
            onClick={() => togglePostReaction(post.id, likeCount)}
            aria-label={liked ? t("social.unlikeNotice") : t("social.likeNotice")}
            aria-pressed={liked}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full"
          >
            <Heart className={`h-6 w-6 ${liked ? "fill-[#C8102E] text-[#C8102E]" : "text-[var(--foreground)]"}`} />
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
            <Send className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => toggleSavePost(post.id)}
            aria-label={saved ? t("common.unsave") : t("common.save")}
            aria-pressed={saved}
            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full"
          >
            <Bookmark className={`h-6 w-6 ${saved ? "fill-current text-[#1F5C42]" : "text-[var(--foreground)]"}`} />
          </button>
        </div>

        <p className="text-sm font-semibold">
          {t("social.likesCount", { count: likeCount })}
        </p>
        <div className="mt-1 text-sm leading-relaxed">
          <span className="mr-1.5 font-semibold">{pickLocalized(post.authorName, locale)}</span>
          <span>{captionOpen || caption.length <= 120 ? caption : `${caption.slice(0, 120).trimEnd()}…`}</span>
          {caption.length > 120 && (
            <button
              type="button"
              onClick={() => setCaptionOpen((open) => !open)}
              className="ml-1 min-h-8 text-[var(--muted)]"
            >
              {captionOpen ? t("social.showLess") : t("social.showMore")}
            </button>
          )}
        </div>
        {comments.length > 0 && (
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="mt-1 min-h-9 text-left text-sm text-[var(--muted)]"
          >
            {t("social.viewComments", { count: comments.length })}
          </button>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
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
        </time>
      </div>

      {commentsOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#17191B]/65" onMouseDown={() => setCommentsOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`comments-title-${post.id}`}
            onMouseDown={(event) => event.stopPropagation()}
            className="max-h-[82dvh] w-full max-w-[470px] border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3"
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
                  <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1F5C42] text-[10px] font-bold text-[#F4F1EA]">
                    {comment.authorInitials}
                  </span>
                  <p className="min-w-0 pt-1 leading-relaxed">
                    <span className="mr-1.5 font-semibold">{pickLocalized(comment.authorName, locale)}</span>
                    {pickLocalized(comment.content, locale)}
                  </p>
                </div>
              ))}
              {comments.length === 0 && <p className="py-8 text-center text-sm text-[var(--muted)]">{t("social.noCommentsYet")}</p>}
            </div>
            <form onSubmit={handleCommentSubmit} className="mt-2 flex items-center gap-2 border-t border-[var(--border)] pt-3">
              <input
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                aria-label={t("social.writeComment")}
                placeholder={t("social.writeComment")}
                className="h-11 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--background)] px-4 text-sm outline-none focus:border-[#1F5C42]"
              />
              <button type="submit" disabled={commentText.trim().length < 2} className="inline-flex h-11 min-w-11 items-center justify-center rounded-full bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA] disabled:opacity-45">
                {t("social.postComment")}
              </button>
            </form>
          </section>
        </div>
      )}

      {shareOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#17191B]/65" onMouseDown={() => setShareOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`share-title-${post.id}`}
            onMouseDown={(event) => event.stopPropagation()}
            className="w-full max-w-[470px] border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3"
          >
            <div className="mx-auto mb-3 h-1 w-10 bg-[var(--border)]" />
            <div className="flex items-center justify-between">
              <h2 id={`share-title-${post.id}`} className="text-base font-bold">{t("common.share")}</h2>
              <button type="button" aria-label={t("common.close")} onClick={() => setShareOpen(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-full">
                <X className="h-5 w-5" />
              </button>
            </div>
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
        </div>
      )}
    </article>
  );
}
