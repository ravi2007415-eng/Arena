"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  EyeOff,
  Flag,
  MapPin,
  Phone,
  Share2,
  ShieldAlert,
  Trophy,
  UserX,
  Users,
} from "lucide-react";
import { useApp } from "@/components/AppProviders";
import { REPORT_REASONS } from "@/lib/constants";
import type { Tournament } from "@/lib/types";
import {
  buildMapUrl,
  buildWhatsAppShareUrl,
  formatDisplayDate,
  getDaysUntil,
} from "@/lib/utils";

export function TournamentDetailClient({
  tournament: rawTournament,
}: {
  tournament: Tournament;
}) {
  const {
    isSaved,
    toggleSave,
    t,
    todayIso,
    origin,
    blockPost,
    blockOrganizer,
    blockedPostIds,
    blockedOrganizerIds,
    submitReport,
    applyModeration,
  } = useApp();

  const tournament = applyModeration(rawTournament);
  const isBlocked =
    blockedPostIds.includes(tournament.id) ||
    blockedOrganizerIds.includes(tournament.organizer_id);

  const saved = isSaved(tournament.id);
  const daysLeft = todayIso
    ? getDaysUntil(tournament.last_register_date, todayIso)
    : null;

  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<"post" | "organizer">("post");
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportNotes, setReportNotes] = useState("");
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const mapUrl = buildMapUrl(tournament);
  const shareTarget = origin
    ? `${origin}/tournament/${tournament.id}`
    : `/tournament/${tournament.id}`;
  const whatsappUrl = buildWhatsAppShareUrl(tournament, shareTarget);
  const telHref = `tel:${tournament.phone.replace(/[^\d+]/g, "")}`;

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    submitReport({
      tournament_id: tournament.id,
      tournament_title: tournament.title,
      organizer_id: tournament.organizer_id,
      organizer_name: tournament.organizer_name,
      target_type: reportTarget,
      reason: reportReason,
      notes: reportNotes.trim() || undefined,
    });
    setReportSubmitted(true);
    setReportNotes("");
  };

  if (isBlocked) {
    return (
      <div className="space-y-4 px-3 pb-6 pt-6 text-center sm:px-4">
        <p className="text-base font-bold text-[var(--foreground)]">
          This tournament or organizer is blocked on your device.
        </p>
        <p className="text-sm text-[var(--muted)]">
          You can unblock posts and organizers anytime in Profile.
        </p>
        <div className="flex justify-center gap-2">
          <Link
            href="/"
            className="inline-flex h-11 min-w-[44px] items-center rounded bg-[#1F5C42] px-4 text-sm text-[#F4F1EA]"
          >
            Back to feed
          </Link>
          <Link
            href="/login"
            className="inline-flex h-11 min-w-[44px] items-center rounded border border-[var(--border)] px-4 text-sm text-[var(--foreground)]"
          >
            Manage blocks
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-2 px-3 pt-3 sm:px-4">
        <Link
          href="/"
          className="inline-flex h-11 min-w-[44px] items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] hover:border-[#1F5C42]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        {tournament.verified_at && (
          <span className="inline-flex items-center gap-1 rounded bg-[#1F5C42] px-2.5 py-1 text-xs text-[#F4F1EA]">
            <BadgeCheck className="h-3.5 w-3.5" />
            Verified
          </span>
        )}
      </div>

      {/* Edge-to-Edge 4:5 Poster */}
      <div className="aspect-[4/5] w-full overflow-hidden bg-[#1F5C42]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={tournament.poster_url}
          alt={`${tournament.title} poster`}
          className="h-full w-full object-cover"
        />
      </div>

      {/* Title, Organizer & Action Buttons */}
      <section className="space-y-4 px-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-[#1F5C42] px-2.5 py-0.5 text-[#F4F1EA]">
            {tournament.sport}
          </span>
          <span className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[var(--foreground)]">
            {tournament.category}
          </span>
          <span className="text-[var(--muted)]">{tournament.district}</span>
          {daysLeft !== null && (
            <span
              className={`rounded px-2 py-0.5 ${
                daysLeft >= 0
                  ? "bg-[#C8102E] text-[#F4F1EA]"
                  : "border border-[var(--border)] text-[var(--muted)]"
              }`}
            >
              {daysLeft < 0
                ? "Reg closed"
                : daysLeft === 0
                ? "Closes today"
                : `${daysLeft}d left to reg`}
            </span>
          )}
        </div>

        <div className="space-y-1">
          <h1 className="break-words text-xl font-bold leading-snug text-[var(--foreground)]">
            {tournament.title}
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Organizer:{" "}
            <span className="font-bold text-[var(--foreground)]">
              {tournament.organizer_name}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={telHref}
            className="inline-flex h-11 items-center justify-center gap-2 rounded bg-[#C8102E] px-3 text-sm text-[#F4F1EA] transition hover:opacity-90"
          >
            <Phone className="h-4 w-4" />
            {t("callOrganizer")}
          </a>

          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded bg-[#1F5C42] px-3 text-sm text-[#F4F1EA] transition hover:opacity-90"
          >
            <MapPin className="h-4 w-4" />
            {t("openMap")}
          </a>

          <button
            type="button"
            onClick={() => toggleSave(tournament.id)}
            className={`inline-flex h-11 items-center justify-center gap-2 rounded border px-3 text-sm transition ${
              saved
                ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]"
            }`}
          >
            <Bookmark
              className="h-4 w-4"
              fill={saved ? "currentColor" : "none"}
            />
            {saved ? t("saved") : t("save")}
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)]"
          >
            <Share2 className="h-4 w-4" />
            {t("shareWhatsapp")}
          </a>
        </div>
      </section>

      {/* Match Info */}
      <section className="space-y-4 border-t border-[var(--border)] px-3 pt-4 sm:px-4">
        <h2 className="text-base font-bold text-[var(--foreground)]">
          Match Details
        </h2>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
          <div>
            <dt className="flex items-center gap-1 text-xs text-[var(--muted)]">
              <Calendar className="h-3.5 w-3.5" /> Start Date
            </dt>
            <dd className="mt-0.5 text-[var(--foreground)]">
              {formatDisplayDate(tournament.start_date)}
            </dd>
          </div>

          <div>
            <dt className="flex items-center gap-1 text-xs text-[var(--muted)]">
              <Clock className="h-3.5 w-3.5" /> Last Register
            </dt>
            <dd className="mt-0.5 text-[var(--foreground)]">
              {formatDisplayDate(tournament.last_register_date)}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[var(--muted)]">Entry Fee</dt>
            <dd className="mt-0.5 break-words text-[var(--foreground)]">
              {tournament.entry_fee}
            </dd>
          </div>

          <div>
            <dt className="flex items-center gap-1 text-xs text-[var(--muted)]">
              <Trophy className="h-3.5 w-3.5" /> Prize
            </dt>
            <dd className="mt-0.5 break-words text-[var(--foreground)]">
              {tournament.prize}
            </dd>
          </div>

          <div>
            <dt className="flex items-center gap-1 text-xs text-[var(--muted)]">
              <Users className="h-3.5 w-3.5" /> Team Size
            </dt>
            <dd className="mt-0.5 break-words text-[var(--foreground)]">
              {tournament.team_size}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[var(--muted)]">Age Limit</dt>
            <dd className="mt-0.5 break-words text-[var(--foreground)]">
              {tournament.age_limit}
            </dd>
          </div>
        </dl>

        <div className="border-t border-[var(--border)] pt-3 text-sm">
          <p className="text-xs text-[var(--muted)]">Venue &amp; District</p>
          <p className="mt-0.5 break-words text-[var(--foreground)]">
            {tournament.venue}, {tournament.district}, Tamil Nadu
          </p>
        </div>

        <div className="border-t border-[var(--border)] pt-3 text-sm">
          <p className="text-xs text-[var(--muted)]">Rules &amp; Reporting</p>
          <p className="mt-1 whitespace-pre-line break-words leading-relaxed text-[var(--foreground)]">
            {tournament.rules}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-sm">
          <span className="text-[var(--muted)]">Phone: {tournament.phone}</span>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setReportTarget("post");
                setReportSubmitted(false);
                setReportOpen((prev) => !prev);
              }}
              className="inline-flex h-11 min-w-[44px] items-center gap-1.5 px-2 text-sm text-[#C8102E] hover:underline"
            >
              <Flag className="h-3.5 w-3.5" />
              {t("reportNotice")}
            </button>

            <button
              type="button"
              onClick={() => blockPost(tournament.id)}
              className="inline-flex h-11 min-w-[44px] items-center gap-1.5 px-2 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <EyeOff className="h-3.5 w-3.5" />
              Hide Post
            </button>

            <button
              type="button"
              onClick={() => blockOrganizer(tournament.organizer_id)}
              className="inline-flex h-11 min-w-[44px] items-center gap-1.5 px-2 text-sm text-[#C8102E] hover:underline"
            >
              <Ban className="h-3.5 w-3.5" />
              Block Organizer
            </button>
          </div>
        </div>
      </section>

      {reportOpen && (
        <section className="mx-3 rounded border border-[#C8102E]/50 bg-[var(--surface)] p-4 sm:mx-4">
          <div className="mb-3 flex items-center gap-2 text-[#C8102E]">
            <ShieldAlert className="h-4 w-4" />
            <h3 className="text-sm font-bold">Report Post or Organizer</h3>
          </div>

          {reportSubmitted ? (
            <div className="flex items-center gap-2 rounded border border-[#1F5C42] bg-[#1F5C42]/20 p-3 text-sm text-[var(--foreground)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Report submitted to Arena moderators. You can review it under Admin Desk.
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmitReport} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget("post")}
                  className={`inline-flex h-11 items-center justify-center gap-1.5 rounded border text-xs ${
                    reportTarget === "post"
                      ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                      : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report Post
                </button>
                <button
                  type="button"
                  onClick={() => setReportTarget("organizer")}
                  className={`inline-flex h-11 items-center justify-center gap-1.5 rounded border text-xs ${
                    reportTarget === "organizer"
                      ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                      : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
                  }`}
                >
                  <UserX className="h-3.5 w-3.5" />
                  Report Organizer
                </button>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">
                  Reason
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
                >
                  {REPORT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  placeholder="Share what looks wrong..."
                  className="w-full rounded border border-[var(--border)] bg-[var(--background)] p-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="h-11 min-w-[44px] rounded border border-[var(--border)] px-4 text-sm text-[var(--foreground)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-11 min-w-[44px] rounded bg-[#C8102E] px-4 text-sm text-[#F4F1EA]"
                >
                  Submit Report
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
