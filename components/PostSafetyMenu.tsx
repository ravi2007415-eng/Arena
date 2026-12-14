"use client";

import { useState } from "react";
import {
  Ban,
  CheckCircle2,
  EyeOff,
  Flag,
  MoreHorizontal,
  ShieldAlert,
  UserX,
  X,
} from "lucide-react";
import { REPORT_REASONS } from "@/lib/constants";
import type { Tournament } from "@/lib/types";
import { useApp } from "./AppProviders";

export function PostSafetyMenu({
  tournament,
  onAfterBlock,
}: {
  tournament: Tournament;
  onAfterBlock?: () => void;
}) {
  const { blockPost, blockOrganizer, submitReport } = useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<"post" | "organizer" | null>(
    null
  );
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [notes, setNotes] = useState("");
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    submitReport({
      tournament_id: tournament.id,
      tournament_title: tournament.title,
      organizer_id: tournament.organizer_id,
      organizer_name: tournament.organizer_name,
      target_type: reportTarget,
      reason,
      notes: notes.trim() || undefined,
    });
    setDoneMsg(
      reportTarget === "organizer"
        ? `Organizer "${tournament.organizer_name}" reported to Arena Admin.`
        : "Post reported to Arena Admin."
    );
    setReportTarget(null);
    setNotes("");
  };

  const handleBlockPost = () => {
    blockPost(tournament.id);
    setMenuOpen(false);
    onAfterBlock?.();
  };

  const handleBlockOrganizer = () => {
    blockOrganizer(tournament.organizer_id);
    setMenuOpen(false);
    onAfterBlock?.();
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setDoneMsg(null);
          setReportTarget(null);
          setMenuOpen((prev) => !prev);
        }}
        aria-label={`Report or block ${tournament.title}`}
        aria-expanded={menuOpen}
        className="inline-flex h-11 w-11 items-center justify-center rounded text-[var(--muted)] transition hover:text-[var(--foreground)]"
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>

      {menuOpen && (
        <div className="mx-0 mt-1 rounded border border-[var(--border)] bg-[var(--surface)] p-3 text-sm sm:w-80 sm:absolute sm:right-0 sm:z-30">
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border)] pb-1.5">
            <span className="text-xs font-bold text-[var(--foreground)]">
              Safety &amp; Moderation
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close safety menu"
              className="inline-flex h-11 w-11 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {doneMsg ? (
            <div className="flex items-start gap-2 rounded border border-[#1F5C42] bg-[#1F5C42]/20 p-3 text-xs text-[var(--foreground)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{doneMsg}</span>
            </div>
          ) : reportTarget ? (
            <form onSubmit={handleReportSubmit} className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#C8102E]">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  {reportTarget === "organizer"
                    ? `Report ${tournament.organizer_name}`
                    : "Report this post"}
                </span>
              </div>

              <select
                aria-label="Report reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional details for moderators..."
                className="w-full rounded border border-[var(--border)] bg-[var(--background)] p-2 text-xs text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="h-11 min-w-[44px] rounded border border-[var(--border)] px-3 text-xs text-[var(--foreground)]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="h-11 min-w-[44px] rounded bg-[#C8102E] px-3.5 text-xs text-[#F4F1EA]"
                >
                  Submit
                </button>
              </div>
            </form>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              <button
                type="button"
                onClick={() => setReportTarget("post")}
                className="flex min-h-[44px] w-full items-center gap-2.5 py-2 text-left text-xs text-[var(--foreground)] hover:opacity-80"
              >
                <Flag className="h-4 w-4 shrink-0 text-[#C8102E]" />
                <span>Report Post</span>
              </button>

              <button
                type="button"
                onClick={() => setReportTarget("organizer")}
                className="flex min-h-[44px] w-full items-center gap-2.5 py-2 text-left text-xs text-[var(--foreground)] hover:opacity-80"
              >
                <UserX className="h-4 w-4 shrink-0 text-[#C8102E]" />
                <span className="break-words">
                  Report Organizer ({tournament.organizer_name})
                </span>
              </button>

              <button
                type="button"
                onClick={handleBlockPost}
                className="flex min-h-[44px] w-full items-center gap-2.5 py-2 text-left text-xs text-[var(--foreground)] hover:opacity-80"
              >
                <EyeOff className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                <span>Block / Hide This Post</span>
              </button>

              <button
                type="button"
                onClick={handleBlockOrganizer}
                className="flex min-h-[44px] w-full items-center gap-2.5 py-2 text-left text-xs text-[#C8102E] hover:opacity-80"
              >
                <Ban className="h-4 w-4 shrink-0" />
                <span className="break-words">
                  Block Organizer ({tournament.organizer_name})
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
