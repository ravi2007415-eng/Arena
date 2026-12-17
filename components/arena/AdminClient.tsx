"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  Flag,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";
import type { UserRole } from "@/lib/arena-types";
import { formatRelativeMinutes, pickLocalized } from "@/lib/i18n";
import { canAccessAdmin } from "@/lib/rbac";
import { useArena } from "../ArenaProvider";
import {
  DistrictActivityChart,
  FixtureActivityBarChart,
  SportDistributionChart,
} from "./ActivityCharts";
import { SportScoreboard } from "./LiveMatchClient";
import { EmptyState } from "./SportGraphics";
import { StatusBadge } from "./StatusBadge";

type AdminTab =
  | "overview"
  | "approvals"
  | "fixtures"
  | "live"
  | "users"
  | "reports"
  | "notifications"
  | "audit";

export function AdminClient() {
  const {
    locale,
    t,
    currentUser,
    demoMode,
    loginAsDemo,
    fixtures,
    posts,
    teams,
    tournaments,
    venues,
    users,
    reports,
    auditLogs,
    updateFixtureStatus,
    approveSocialPost,
    deleteFixture,
    suspendUser,
    changeUserRole,
    resolveReport,
    pushNotification,
    askConfirm,
    showToast,
  } = useArena();

  const [tab, setTab] = useState<AdminTab>("overview");
  const [broadcastText, setBroadcastText] = useState("");

  if (!canAccessAdmin(currentUser?.role)) {
    return (
      <div className="space-y-4 rounded-2xl border border-[#C8102E]/40 bg-[#C8102E]/10 p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-6 w-6 shrink-0 text-[#C8102E]" />
          <div>
            <h1 className="text-lg font-bold">{t("common.permissionDenied")}</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t("common.permissionDeniedDesc")}
            </p>
          </div>
        </div>
        {demoMode && (
          <button
            type="button"
            onClick={() => loginAsDemo("admin@arena.demo")}
            className="inline-flex h-11 items-center rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            Switch to Admin Demo Account
          </button>
        )}
      </div>
    );
  }

  const pendingApprovals = fixtures.filter((f) => !f.approved || f.status === "pending");
  const pendingPostApprovals = posts.filter((p) => !p.approved);
  const liveFixtures = fixtures.filter((f) => f.status === "live" || f.status === "break");
  const openReports = reports.filter((r) => r.status === "open");

  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: "overview", label: t("admin.overview") },
    {
      id: "approvals",
      label: t("admin.approvals"),
      count: pendingApprovals.length + pendingPostApprovals.length,
    },
    { id: "fixtures", label: t("admin.fixtures"), count: fixtures.length },
    { id: "live", label: t("admin.liveMatches"), count: liveFixtures.length },
    { id: "users", label: t("admin.users"), count: users.length },
    { id: "reports", label: t("admin.reports"), count: openReports.length },
    { id: "notifications", label: t("admin.notifications") },
    { id: "audit", label: t("admin.auditLogs"), count: auditLogs.length },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C8102E] text-[#F4F1EA]">
          <Shield className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold">{t("admin.title")}</h1>
          <p className="text-xs text-[var(--muted)]">{t("admin.subtitle")}</p>
        </div>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold ${
              tab === item.id
                ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span className="rounded-full bg-[var(--background)]/40 px-1.5 py-0.5 text-[10px]">
                {item.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs text-[var(--muted)]">{t("admin.approvals")}</p>
              <p className="mt-1 text-2xl font-extrabold text-[#C8102E]">
                {pendingApprovals.length + pendingPostApprovals.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs text-[var(--muted)]">{t("admin.fixtures")}</p>
              <p className="mt-1 text-2xl font-extrabold">{fixtures.length}</p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs text-[var(--muted)]">{t("admin.tournaments")}</p>
              <p className="mt-1 text-2xl font-extrabold">{tournaments.length}</p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs text-[var(--muted)]">
                {t("admin.teams")} / {t("admin.venues")}
              </p>
              <p className="mt-1 text-2xl font-extrabold">
                {teams.length} / {venues.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <FixtureActivityBarChart fixtures={fixtures} />
            <SportDistributionChart fixtures={fixtures} />
            <DistrictActivityChart fixtures={fixtures} />
          </div>
        </div>
      )}

      {tab === "approvals" && (
        <div className="space-y-4">
          {pendingPostApprovals.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                {t("social.postSportsUpdate")} ({pendingPostApprovals.length})
              </h2>
              {pendingPostApprovals.map((post) => (
                <div
                  key={post.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                      <span className="rounded-full bg-[#1F5C42]/20 px-2 py-0.5 font-semibold text-[#2FB373]">
                        {post.type}
                      </span>
                      <span>
                        {t(`sports.${post.sport}`)} • {post.matchLevel} • {post.districtId}
                      </span>
                    </div>
                    <p className="mt-1 text-base font-bold">{pickLocalized(post.title, locale)}</p>
                    <p className="text-xs text-[var(--muted)]">
                      {pickLocalized(post.authorName, locale)} • {pickLocalized(post.content, locale)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => approveSocialPost(post.id, true)}
                      className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#1F5C42] px-3.5 text-xs font-semibold text-[#F4F1EA]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {t("admin.approve")}
                    </button>
                    <button
                      type="button"
                      onClick={() => approveSocialPost(post.id, false)}
                      className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#C8102E] px-3.5 text-xs font-semibold text-[#F4F1EA]"
                    >
                      <XCircle className="h-4 w-4" />
                      {t("admin.reject")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {pendingApprovals.length === 0 && pendingPostApprovals.length === 0 ? (
            <EmptyState
              variant="empty"
              title={t("admin.noPending")}
              description={t("admin.subtitle")}
            />
          ) : (
            pendingApprovals.map((fix) => (
              <div
                key={fix.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={fix.status} />
                    <span className="text-xs text-[var(--muted)]">
                      {t(`sports.${fix.sport}`)} • {fix.date}
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold">{pickLocalized(fix.title, locale)}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {fix.contactPhone} • {fix.format}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateFixtureStatus(fix.id, "upcoming", true)}
                    className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#1F5C42] px-3.5 text-xs font-semibold text-[#F4F1EA]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {t("admin.approve")}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateFixtureStatus(fix.id, "rejected", false)}
                    className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#C8102E] px-3.5 text-xs font-semibold text-[#F4F1EA]"
                  >
                    <XCircle className="h-4 w-4" />
                    {t("admin.reject")}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "fixtures" && (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-xs">
          {fixtures.map((fix) => (
            <div
              key={fix.id}
              className="flex flex-col justify-between gap-2 p-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <Link href={`/${locale}/fixtures/${fix.id}`} className="text-sm font-bold hover:underline">
                  {pickLocalized(fix.title, locale)}
                </Link>
                <p className="text-[var(--muted)]">
                  {t(`sports.${fix.sport}`)} • {fix.date} • {fix.approved ? "Approved" : "Pending"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={fix.status} />
                <button
                  type="button"
                  onClick={() => updateFixtureStatus(fix.id, "postponed", true)}
                  className="h-9 rounded-lg border border-[var(--border)] px-2.5 font-semibold"
                >
                  {t("admin.postpone")}
                </button>
                <button
                  type="button"
                  onClick={() => updateFixtureStatus(fix.id, "cancelled", true)}
                  className="h-9 rounded-lg border border-[#C8102E]/40 px-2.5 font-semibold text-[#C8102E]"
                >
                  {t("admin.cancelFixture")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: t("admin.deleteConfirmTitle"),
                      description: t("admin.deleteConfirmDesc"),
                      destructive: true,
                      onConfirm: () => deleteFixture(fix.id),
                    })
                  }
                  aria-label={t("common.delete")}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#C8102E] text-[#F4F1EA]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "live" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {liveFixtures.map((fix) => (
            <SportScoreboard key={fix.id} fixture={fix} />
          ))}
        </div>
      )}

      {tab === "users" && (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-xs">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3.5"
            >
              <div>
                <p className="text-sm font-bold">
                  {pickLocalized(u.name, locale)}{" "}
                  {u.suspended && <span className="text-[#C8102E]">(Suspended)</span>}
                </p>
                <p className="text-[var(--muted)]">{u.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Role for ${u.email}`}
                  value={u.role}
                  onChange={(e) => changeUserRole(u.id, e.target.value as UserRole)}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2"
                >
                  <option value="viewer">Viewer</option>
                  <option value="organizer">Organizer</option>
                  <option value="referee">Referee</option>
                  <option value="team_manager">Team Manager</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  type="button"
                  onClick={() => suspendUser(u.id)}
                  className="h-9 rounded-lg border border-[#C8102E]/40 px-2.5 font-semibold text-[#C8102E]"
                >
                  {u.suspended ? t("admin.activateUser") : t("admin.suspendUser")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-2.5">
          {reports.length === 0 ? (
            <EmptyState
              variant="empty"
              title={t("admin.noReports")}
              description={t("admin.subtitle")}
            />
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs"
              >
                <div>
                  <p className="inline-flex items-center gap-1.5 font-bold text-[#C8102E]">
                    <Flag className="h-3.5 w-3.5" />
                    {pickLocalized(rep.reason, locale)} ({rep.status})
                  </p>
                  <p className="mt-0.5 text-[var(--muted)]">
                    Fixture: {rep.fixtureId} {rep.notes ? `• ${rep.notes}` : ""}
                  </p>
                </div>
                {rep.status === "open" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => resolveReport(rep.id, "resolved", true)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#C8102E] px-3 font-semibold text-[#F4F1EA]"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Reject Post
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveReport(rep.id, "dismissed", false)}
                      className="h-9 rounded-lg border border-[var(--border)] px-3 font-semibold"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "notifications" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!broadcastText.trim()) return;
            pushNotification({
              category: "system",
              title: { en: "Arena Admin Broadcast", ta: "Arena நிர்வாக அறிவிப்பு" },
              body: { en: broadcastText.trim(), ta: broadcastText.trim() },
            });
            setBroadcastText("");
            showToast({ title: t("notifications.demoAlertSent"), variant: "success" });
          }}
          className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <input
            type="text"
            value={broadcastText}
            onChange={(e) => setBroadcastText(e.target.value)}
            placeholder="System-wide announcement to users..."
            className="h-11 min-w-[200px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
          />
          <button
            type="submit"
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            <Send className="h-4 w-4" />
            Send Broadcast
          </button>
        </form>
      )}

      {tab === "audit" && (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="flex items-center justify-between gap-2 p-3.5">
              <div>
                <p className="font-bold">{pickLocalized(log.action, locale)}</p>
                <p className="text-[var(--muted)]">
                  {log.actorEmail} ({log.actorRole}) • Target: {log.target}
                </p>
              </div>
              <span className="shrink-0 text-[var(--muted)]">
                {formatRelativeMinutes(log.createdAt, locale)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
