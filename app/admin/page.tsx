"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  Flag,
  Shield,
  Trash2,
  XCircle,
} from "lucide-react";
import { useApp } from "@/components/AppProviders";
import { SAMPLE_TOURNAMENTS } from "@/lib/sample-data";
import type { Tournament } from "@/lib/types";

const INITIAL_PENDING: Tournament[] = [
  {
    id: "pending-1",
    organizer_id: "org-p1",
    title: "Dindigul Pongal Cup Kabaddi Tournament",
    sport: "Kabaddi",
    category: "Open",
    district: "Dindigul",
    venue: "Palani Municipal Ground",
    map_link: "",
    start_date: "2027-01-15",
    last_register_date: "2027-01-12",
    entry_fee: "₹700 / team",
    prize: "₹30,000",
    team_size: "7 + 5",
    rules: "Knockout format.",
    age_limit: "Open",
    organizer_name: "Palani Youth Club",
    phone: "+91 98421 00011",
    poster_url: "/posters/kabaddi.svg",
    status: "pending",
    verified_at: null,
    created_at: "2026-12-12T10:00:00Z",
  },
  {
    id: "pending-2",
    organizer_id: "org-p2",
    title: "Vellore Inter-College Football Knockouts",
    sport: "Football",
    category: "College Men",
    district: "Vellore",
    venue: "Fort Ground",
    map_link: "",
    start_date: "2027-01-22",
    last_register_date: "2027-01-19",
    entry_fee: "₹1,200 / team",
    prize: "₹45,000",
    team_size: "7 + 3",
    rules: "College ID mandatory.",
    age_limit: "U-23",
    organizer_name: "Fort City FC",
    phone: "+91 98421 00022",
    poster_url: "/posters/football.svg",
    status: "pending",
    verified_at: null,
    created_at: "2026-12-12T11:00:00Z",
  },
];

export default function AdminPreviewPage() {
  const {
    reports,
    updateReportStatus,
    moderateTournament,
    applyModeration,
    deletionRequests,
  } = useApp();

  const [pendingList, setPendingList] = useState<Tournament[]>(INITIAL_PENDING);
  const liveList = SAMPLE_TOURNAMENTS.map(applyModeration);

  const handlePendingAction = (
    id: string,
    status: "approved" | "rejected",
    verify = false
  ) => {
    setPendingList((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status,
              verified_at: verify ? new Date().toISOString() : item.verified_at,
            }
          : item
      )
    );
  };

  const openReports = reports.filter((r) => (r.status ?? "open") === "open");

  return (
    <div className="space-y-4 px-3 pb-6 pt-3 sm:px-4">
      <div className="flex items-center gap-2.5 border-b border-[var(--border)] pb-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1F5C42] text-[#F4F1EA]">
          <Shield className="h-4.5 w-4.5" />
        </span>
        <div>
          <h1 className="text-lg font-bold text-[var(--foreground)]">
            Admin Moderation Desk
          </h1>
          <p className="text-xs text-[var(--muted)]">
            Phase 1 Preview — Actions apply live in this browser; server enforcement connects in Phase 4.
          </p>
        </div>
      </div>

      {/* Pending Approvals Queue */}
      <section className="overflow-hidden rounded border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5">
          <h2 className="text-sm font-bold text-[var(--foreground)]">
            Pending Queue ({pendingList.filter((i) => i.status === "pending").length})
          </h2>
          <span className="rounded bg-[#C8102E] px-2 py-0.5 text-xs text-[#F4F1EA]">
            Hidden until approved
          </span>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {pendingList.map((item) => (
            <div key={item.id} className="space-y-2.5 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-bold text-[var(--foreground)]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {item.sport} • {item.district} • {item.organizer_name} •{" "}
                    {item.start_date}
                  </p>
                </div>
                <span className="shrink-0 rounded border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--foreground)]">
                  {item.status}
                  {item.verified_at ? " • verified" : ""}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handlePendingAction(item.id, "approved", false)}
                  className="inline-flex h-11 min-w-[44px] items-center gap-1 rounded bg-[#1F5C42] px-3 text-xs text-[#F4F1EA]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => handlePendingAction(item.id, "approved", true)}
                  className="inline-flex h-11 min-w-[44px] items-center gap-1 rounded border border-[var(--border)] px-3 text-xs text-[var(--foreground)]"
                >
                  <BadgeCheck className="h-3.5 w-3.5" /> Approve &amp; Verify
                </button>
                <button
                  type="button"
                  onClick={() => handlePendingAction(item.id, "rejected", false)}
                  className="inline-flex h-11 min-w-[44px] items-center gap-1 rounded bg-[#C8102E] px-3 text-xs text-[#F4F1EA]"
                >
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Reports Moderation Queue */}
      <section className="overflow-hidden rounded border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-[#C8102E]" />
            <h2 className="text-sm font-bold text-[var(--foreground)]">
              Reports Queue ({openReports.length} open)
            </h2>
          </div>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {reports.map((rep) => {
            const status = rep.status ?? "open";
            return (
              <div key={rep.id} className="space-y-2.5 p-3.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-bold text-[var(--foreground)]">
                      {rep.target_type === "organizer"
                        ? `Organizer: ${rep.organizer_name ?? rep.organizer_id}`
                        : rep.tournament_title ?? rep.tournament_id}
                    </p>
                    <p className="mt-0.5 text-xs text-[#C8102E]">
                      Reason: {rep.reason}
                    </p>
                    {rep.notes && (
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        Notes: {rep.notes}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--muted)]">
                    {status}
                  </span>
                </div>

                {status === "open" && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        moderateTournament(rep.tournament_id, {
                          status: "rejected",
                        });
                        updateReportStatus(rep.id, "resolved");
                      }}
                      className="inline-flex h-11 min-w-[44px] items-center gap-1 rounded bg-[#C8102E] px-3 text-xs text-[#F4F1EA]"
                    >
                      <Ban className="h-3.5 w-3.5" /> Remove Post
                    </button>
                    <button
                      type="button"
                      onClick={() => updateReportStatus(rep.id, "dismissed")}
                      className="inline-flex h-11 min-w-[44px] items-center rounded border border-[var(--border)] px-3 text-xs text-[var(--foreground)]"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Listings Control */}
      <section className="overflow-hidden rounded border border-[var(--border)] bg-[var(--surface)]">
        <div className="border-b border-[var(--border)] px-3.5 py-2.5">
          <h2 className="text-sm font-bold text-[var(--foreground)]">
            Published Listings Control ({liveList.length})
          </h2>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {liveList.slice(0, 4).map((t) => (
            <div key={t.id} className="space-y-2 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p className="break-words text-sm font-bold text-[var(--foreground)]">
                  {t.title}
                </p>
                <span className="shrink-0 text-xs text-[var(--muted)]">
                  {t.status}
                  {t.verified_at ? " • verified" : ""}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    moderateTournament(t.id, {
                      status: "approved",
                      verified_at: t.verified_at
                        ? null
                        : new Date().toISOString(),
                    })
                  }
                  className="inline-flex h-11 min-w-[44px] items-center gap-1 rounded border border-[var(--border)] px-3 text-xs text-[var(--foreground)]"
                >
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {t.verified_at ? "Unverify" : "Verify"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    moderateTournament(t.id, {
                      status: t.status === "approved" ? "cancelled" : "approved",
                    })
                  }
                  className="inline-flex h-11 min-w-[44px] items-center gap-1 rounded bg-[#C8102E] px-3 text-xs text-[#F4F1EA]"
                >
                  {t.status === "approved" ? "Cancel Notice" : "Restore"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Account Deletion Requests Log */}
      {deletionRequests.length > 0 && (
        <section className="overflow-hidden rounded border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex items-center gap-2 border-b border-[var(--border)] px-3.5 py-2.5">
            <Trash2 className="h-4 w-4 text-[#C8102E]" />
            <h2 className="text-sm font-bold text-[var(--foreground)]">
              Account Deletion Requests ({deletionRequests.length})
            </h2>
          </div>
          <div className="divide-y divide-[var(--border)] text-xs">
            {deletionRequests.map((req) => (
              <div key={req.id} className="p-3.5">
                <p className="font-bold text-[var(--foreground)]">
                  {req.identifier} ({req.source})
                </p>
                <p className="text-[var(--muted)]">{req.reason}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
