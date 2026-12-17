"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Bookmark,
  Calendar,
  Check,
  CornerDownRight,
  ExternalLink,
  EyeOff,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Navigation,
  Phone,
  Radio,
  Send,
  Share2,
  ThumbsUp,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { REPORT_REASONS } from "@/lib/constants";
import {
  formatLocaleDate,
  formatLocaleTime,
  formatRelativeMinutes,
  pickLocalized,
} from "@/lib/i18n";
import { getSportTheme } from "@/lib/sport-themes";
import { haversineKm } from "@/lib/utils";
import { useArena } from "../ArenaProvider";
import { MatchLevelBadge } from "./MatchLevelBadge";
import { SportGlyph, SportPatternSvg } from "./SportGraphics";
import { StatusBadge, TeamBadge } from "./StatusBadge";

export function SocialPostCard({ post }: { post: FeedPost }) {
  const {
    locale,
    t,
    fixtures,
    teams,
    venues,
    districts,
    userLocation,
    supportedPostIds,
    interestedPostIds,
    attendingPostIds,
    joinedPlayerPostIds,
    savedPostIds,
    followedOrganizerIds,
    togglePostReaction,
    joinPostAsPlayer,
    toggleSavePost,
    toggleFollowOrganizer,
    hidePost,
    addPostComment,
    submitReport,
    showToast,
  } = useArena();

  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [imageError, setImageError] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [menuOpen]);

  const theme = getSportTheme(post.sport);
  const fixture = post.fixtureId
    ? fixtures.find((f) => f.id === post.fixtureId)
    : undefined;
  const venue = post.venueId
    ? venues.find((v) => v.id === post.venueId)
    : undefined;
  const district = districts.find((d) => d.id === post.districtId);

  const homeTeam = fixture
    ? teams.find((tm) => tm.id === fixture.homeTeamId)
    : undefined;
  const awayTeam = fixture
    ? teams.find((tm) => tm.id === fixture.awayTeamId)
    : undefined;

  const isSupported = supportedPostIds.includes(post.id);
  const isInterested = interestedPostIds.includes(post.id);
  const isAttending = attendingPostIds.includes(post.id);
  const isJoinedPlayer = joinedPlayerPostIds.includes(post.id);
  const isSaved = savedPostIds.includes(post.id);
  const isFollowingAuthor = followedOrganizerIds.includes(post.authorId);

  const targetCoords = venue
    ? { lat: venue.lat, lng: venue.lng }
    : district
    ? { lat: district.lat, lng: district.lng }
    : null;

  const distanceKm =
    userLocation && targetCoords
      ? Math.max(
          1,
          Math.round(
            haversineKm(
              userLocation.lat,
              userLocation.lng,
              targetCoords.lat,
              targetCoords.lng
            )
          )
        )
      : null;

  const directionsHref = targetCoords
    ? `https://www.google.com/maps/search/?api=1&query=${targetCoords.lat},${targetCoords.lng}`
    : `/${locale}/venues`;

  const handleShare = async () => {
    const sharePath = fixture
      ? `/${locale}/fixtures/${fixture.id}`
      : `/${locale}/explore`;
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${sharePath}`
        : sharePath;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: pickLocalized(post.title, locale),
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback
      }
    }
    await navigator.clipboard?.writeText(shareUrl);
    showToast({ title: t("common.linkCopied"), variant: "success" });
  };

  const handleWhatsAppShare = () => {
    const sharePath = fixture
      ? `/${locale}/fixtures/${fixture.id}`
      : `/${locale}/explore`;
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${sharePath}`
        : sharePath;
    const msg = `${pickLocalized(post.title, locale)} — ${shareUrl}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const roleTranslationKey: Record<FeedPost["authorRole"], string> = {
    Organizer: "social.roleOrganizer",
    Team: "social.roleTeam",
    Player: "social.rolePlayer",
    Coach: "social.roleCoach",
    Fan: "social.roleFan",
  };

  const isLive = fixture?.status === "live" || post.type === "live_update";

  return (
    <article className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition duration-200 hover:border-[#2FB373]/60">
      <div className="h-1 w-full" style={{ backgroundColor: theme.primaryColor }} />
      <SportPatternSvg
        sport={post.sport}
        className="pointer-events-none absolute -right-4 top-10 h-32 w-48 opacity-12"
      />

      <div className="relative z-10 p-4 sm:p-5">
        {/* Author Header Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-[#17191B]"
              style={{ backgroundColor: theme.primaryColor }}
            >
              {post.authorInitials}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-sm font-bold text-[var(--foreground)]">
                  {pickLocalized(post.authorName, locale)}
                </p>
                {post.authorVerified && (
                  <BadgeCheck
                    className="h-4 w-4 shrink-0 text-[#2FB373]"
                    aria-label="Verified"
                  />
                )}
                <span className="rounded-md bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                  {t(roleTranslationKey[post.authorRole])}
                </span>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--muted)]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-[#C8102E]" />
                  {district ? pickLocalized(district.name, locale) : post.districtId}
                </span>
                {distanceKm !== null && (
                  <span className="font-semibold text-[#2FB373]">
                    • {t("common.kmAway", { km: distanceKm })}
                  </span>
                )}
                <span>• {formatRelativeMinutes(post.createdAt, locale)}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleFollowOrganizer(post.authorId)}
              className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold ${
                isFollowingAuthor
                  ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                  : "border-[var(--border)] text-[var(--foreground)] hover:border-[#2FB373]"
              }`}
            >
              {isFollowingAuthor ? (
                <Check className="h-3 w-3" />
              ) : (
                <UserPlus className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">
                {isFollowingAuthor
                  ? t("social.followingOrganizer")
                  : t("social.followOrganizer")}
              </span>
            </button>

            <div ref={menuContainerRef} className="relative">
              <button
                ref={menuTriggerRef}
                type="button"
                onClick={() => setMenuOpen((p) => !p)}
                aria-label="More post actions"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Post actions"
                  className="absolute right-0 z-30 mt-1.5 w-48 space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 text-xs shadow-xl"
                >
                  <button
                    type="button"
                    onClick={() => {
                      hidePost(post.id);
                      setMenuOpen(false);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 hover:bg-[var(--surface-elevated)]"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    {t("social.hidePost")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hidePost(post.id);
                      setMenuOpen(false);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 hover:bg-[var(--surface-elevated)]"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    {t("social.notInterested")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReportOpen(true);
                      setMenuOpen(false);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 text-[#C8102E] hover:bg-[#C8102E]/10"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {t("common.report")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sport Tag, Match Level & Post Type Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-[#17191B]"
            style={{ backgroundColor: theme.primaryColor }}
          >
            <SportGlyph sport={post.sport} className="h-3 w-3" />
            {t(`sports.${post.sport}`)}
          </span>
          <MatchLevelBadge level={post.matchLevel} />
          {isLive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C8102E] px-2.5 py-0.5 text-[11px] font-bold text-[#F4F1EA]">
              <Radio className="h-3 w-3 animate-live-dot" />
              {t("fixtures.statusLive")}
            </span>
          )}
        </div>

        {/* Title & Body */}
        <h3 className="mt-2.5 text-base font-bold leading-snug text-[var(--foreground)] sm:text-lg">
          {pickLocalized(post.title, locale)}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
          {pickLocalized(post.content, locale)}
        </p>

        {/* Positions / Skill Tags if Looking for Players or Available */}
        {(post.positionsNeeded || post.skillLevel) && (
          <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
            {post.positionsNeeded && (
              <span className="rounded-lg border border-[#2FB373]/40 bg-[#2FB373]/10 px-2.5 py-1 font-semibold text-[#2FB373]">
                {t("social.positionsNeeded")}: {pickLocalized(post.positionsNeeded, locale)}
              </span>
            )}
            {post.skillLevel && (
              <span className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 font-medium text-[var(--foreground)]">
                {t("social.skillLevel")}: {pickLocalized(post.skillLevel, locale)}
              </span>
            )}
          </div>
        )}

        {/* Linked Matchup Card */}
        {fixture && (
          <Link
            href={`/${locale}/fixtures/${fixture.id}`}
            className="mt-3 block rounded-2xl border border-[var(--border)] bg-[var(--background)] p-3.5 transition hover:border-[#2FB373]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <TeamBadge team={homeTeam} size="sm" />
                <span className="truncate text-xs font-bold text-[var(--foreground)]">
                  {homeTeam ? pickLocalized(homeTeam.name, locale) : "Home"}
                </span>
              </div>
              <span className="shrink-0 rounded-lg bg-[var(--surface)] px-2.5 py-1 text-xs font-extrabold">
                {fixture.status === "live" || fixture.status === "completed"
                  ? `${fixture.liveScore.homeScore} : ${fixture.liveScore.awayScore}`
                  : "VS"}
              </span>
              <div className="flex min-w-0 items-center justify-end gap-2">
                <span className="truncate text-xs font-bold text-[var(--foreground)]">
                  {awayTeam ? pickLocalized(awayTeam.name, locale) : "Away"}
                </span>
                <TeamBadge team={awayTeam} size="sm" />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--muted)]">
              <span>{pickLocalized(fixture.liveScore.periodLabel, locale)}</span>
              <StatusBadge status={fixture.status} regStatus={fixture.registrationStatus} />
            </div>
          </Link>
        )}

        {/* Poster / Image (with safe fallback on load error) */}
        {post.mediaUrl && !imageError && (
          <div className="mt-3 overflow-hidden rounded-2xl border border-[var(--border)] bg-[#13171A]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.mediaUrl}
              alt={pickLocalized(post.title, locale)}
              onError={() => setImageError(true)}
              className="max-h-72 w-full object-cover"
            />
          </div>
        )}

        {/* Date, Venue, Entry Fee & Attendance Metadata */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)]/65 px-3 py-2 text-xs text-[var(--muted)]">
          {post.date && (
            <span className="inline-flex items-center gap-1 text-[var(--foreground)]">
              <Calendar className="h-3.5 w-3.5 text-[#2FB373]" />
              {formatLocaleDate(post.date, locale)}
              {post.time ? ` • ${formatLocaleTime(post.time, locale)}` : ""}
            </span>
          )}
          {venue && (
            <Link
              href={`/${locale}/venues/${venue.id}`}
              className="inline-flex items-center gap-1 hover:text-[#2FB373] hover:underline"
            >
              <MapPin className="h-3.5 w-3.5 text-[#C8102E]" />
              {pickLocalized(venue.name, locale)}
            </Link>
          )}
          {post.entryFee && (
            <span className="font-semibold text-[var(--foreground)]">
              {pickLocalized(post.entryFee, locale)}
            </span>
          )}
        </div>

        {/* Attendance Stats Row */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
          <span>{t("social.playersInterested", { count: post.interestedCount })}</span>
          <span>{t("social.viewersAttending", { count: post.attendingCount })}</span>
          {typeof post.slotsRemaining === "number" && post.slotsRemaining > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-[#2FB373]">
              <Users className="h-3.5 w-3.5" />
              {t("social.slotsRemaining", { count: post.slotsRemaining })}
            </span>
          )}
        </div>

        {/* Participate / Attend / Directions Row */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => togglePostReaction(post.id, "interested")}
            aria-pressed={isInterested}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
              isInterested
                ? "border-[#2FB373] bg-[#2FB373]/15 text-[#2FB373]"
                : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:border-[#2FB373]"
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isInterested ? "fill-current" : ""}`} />
            {t("social.imInterested")}
          </button>

          <button
            type="button"
            onClick={() => togglePostReaction(post.id, "attending")}
            aria-pressed={isAttending}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
              isAttending
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:border-[#2FB373]"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            {isAttending ? t("social.attending") : t("social.attendMatch")}
          </button>

          {typeof post.slotsRemaining === "number" && post.slotsRemaining > 0 && (
            <button
              type="button"
              disabled={isJoinedPlayer}
              onClick={() => joinPostAsPlayer(post.id)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#C8102E] px-3 text-xs font-semibold text-[#F4F1EA] disabled:opacity-60"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {isJoinedPlayer ? t("social.joinedAsPlayer") : t("social.joinAsPlayer")}
            </button>
          )}

          {post.registrationLink && (
            <a
              href={post.registrationLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold hover:border-[#2FB373]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t("social.register")}
            </a>
          )}

          <a
            href={directionsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold hover:border-[#2FB373]"
          >
            <Navigation className="h-3.5 w-3.5 text-[#2FB373]" />
            {t("common.getDirections")}
          </a>

          {post.contactPhone && (
            <a
              href={`tel:${post.contactPhone.replace(/[^\d+]/g, "")}`}
              className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold hover:border-[#2FB373]"
            >
              <Phone className="h-3.5 w-3.5" />
              {t("common.call")}
            </a>
          )}
        </div>

        {/* Report Inline Form */}
        {reportOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitReport({
                targetType: "fixture",
                fixtureId: post.fixtureId ?? post.id,
                reason: { en: reportReason, ta: reportReason },
                notes: `Reported post: ${post.title.en}`,
              });
              setReportOpen(false);
            }}
            className="mt-3 flex flex-wrap gap-2 rounded-xl border border-[#C8102E]/40 bg-[var(--background)] p-3 text-xs"
          >
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="h-10 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-10 rounded-lg bg-[#C8102E] px-3 font-semibold text-[#F4F1EA]"
            >
              {t("common.submit")}
            </button>
          </form>
        )}

        {/* Social Bar: Support, Comments, Share, Save */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => togglePostReaction(post.id, "support")}
              aria-pressed={isSupported}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 font-semibold transition ${
                isSupported
                  ? "bg-[#2FB373]/15 text-[#2FB373]"
                  : "text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
              }`}
            >
              <ThumbsUp className="h-4 w-4" />
              <span>{t("social.support")}</span>
              <span>({post.supportCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen((p) => !p)}
              aria-expanded={commentsOpen}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 font-semibold text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{t("social.comments")}</span>
              <span>({post.comments.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex h-10 items-center gap-1 rounded-xl px-2.5 font-semibold text-[#2FB373] hover:bg-[var(--background)]"
            >
              WhatsApp
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={t("common.share")}
              className="inline-flex h-10 items-center gap-1 rounded-xl px-2.5 font-semibold text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">{t("common.share")}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleSavePost(post.id)}
              aria-pressed={isSaved}
              aria-label={isSaved ? t("common.unsave") : t("common.save")}
              className={`inline-flex h-10 items-center gap-1 rounded-xl px-2.5 font-semibold ${
                isSaved
                  ? "bg-[#2FB373]/15 text-[#2FB373]"
                  : "text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
              <span className="hidden sm:inline">
                {isSaved ? t("common.saved") : t("common.save")}
              </span>
            </button>
          </div>
        </div>

        {/* Comments & Replies Section */}
        {commentsOpen && (
          <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addPostComment(post.id, commentText);
                setCommentText("");
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={t("social.writeComment")}
                className="h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-xs"
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#1F5C42] px-3 text-xs font-semibold text-[#F4F1EA]"
              >
                <Send className="h-3.5 w-3.5" />
                {t("social.postComment")}
              </button>
            </form>

            {post.comments.map((cmt) => (
              <div
                key={cmt.id}
                className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--foreground)]">
                    {pickLocalized(cmt.authorName, locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setReplyingToId(replyingToId === cmt.id ? null : cmt.id)
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2FB373]"
                  >
                    <CornerDownRight className="h-3 w-3" />
                    {t("social.reply")}
                  </button>
                </div>
                <p className="text-[var(--muted)]">{pickLocalized(cmt.content, locale)}</p>

                {cmt.replies.map((rep) => (
                  <div
                    key={rep.id}
                    className="ml-4 border-l-2 border-[#1F5C42] pl-2.5 text-[11px]"
                  >
                    <p className="font-bold">{pickLocalized(rep.authorName, locale)}</p>
                    <p className="text-[var(--muted)]">{pickLocalized(rep.content, locale)}</p>
                  </div>
                ))}

                {replyingToId === cmt.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addPostComment(post.id, replyText, cmt.id);
                      setReplyText("");
                      setReplyingToId(null);
                    }}
                    className="ml-4 flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={t("social.writeReply")}
                      className="h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="h-9 rounded-lg bg-[#1F5C42] px-2.5 text-xs font-semibold text-[#F4F1EA]"
                    >
                      {t("social.postComment")}
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
