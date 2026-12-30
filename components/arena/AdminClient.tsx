"use client";

import { useEffect, useState } from "react";
import { Ban, Check, FileWarning, RefreshCw, ShieldCheck, Users, X } from "lucide-react";
import type { LocalizedText } from "@/lib/arena-types";
import { formatRelativeMinutes, pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { useAction, useResource, write } from "./community-client";

interface PendingPost {
  id: string;
  title?: LocalizedText;
  authorName?: LocalizedText;
  sport?: string;
  districtId?: string;
  createdAt?: string;
  mediaUrl?: string;
  mediaKind?: "image" | "video";
  content?: LocalizedText;
}

interface ReportItem {
  id: string;
  targetType?: string;
  fixtureId?: string;
  reason?: LocalizedText;
  notes?: string;
  status?: string;
  createdAt?: string;
}

interface AdminUser {
  id: string;
  displayName: string;
  email: string;
  role: string;
  suspended: boolean;
  verified: boolean;
  createdAt?: string;
}

interface Stats {
  users: number;
  posts: number;
  pendingPosts: number;
  openReports: number;
}

type Tab = "pending" | "reports" | "users" | "support";

interface SupportQueue {
  contacts: { id: string; createdAt: string; name: string; contact: string; topic: string; message: string }[];
  deletions: { id: string; createdAt: string; identifier: string; reason: string }[];
}

function SupportInbox() {
  const { data, error, refresh } = useResource<SupportQueue>("/api/admin/support");
  const { ta, locale, busy, run, t } = useAction();
  if (error) return <button className="arena-btn my-4" onClick={refresh}>{t("common.tryAgain")}</button>;
  if (!data) return <p role="status" className="py-4">…</p>;
  const tickets = [
    ...data.deletions.map(d => ({ ...d, kind: "deletion", title: ta ? "கணக்கை நீக்க உதவி" : "Account deletion help",
      sender: d.identifier, text: d.reason })),
    ...data.contacts.map(c => ({ ...c, kind: "contact", title: c.topic, sender: `${c.name} · ${c.contact}`, text: c.message })),
  ];
  return <div className="divide-y divide-line text-sm">
    <div className="arena-row justify-between py-3">
      <h2 className="font-bold">{ta ? "ஆதரவு கோரிக்கைகள்" : "Support requests"}</h2>
      <button className="arena-btn" onClick={refresh}>{ta ? "புதுப்பி" : "Refresh"}</button>
    </div>
    {!tickets.length && <p className="py-8 text-center text-muted">{ta ? "நிலுவையில் கோரிக்கைகள் இல்லை." : "No open requests."}</p>}
    {tickets.map(ticket => <article key={ticket.id} className="space-y-2 py-4 wrap-anywhere">
      <p className="text-xs text-muted">{ticket.id} · {formatRelativeMinutes(ticket.createdAt, locale)}</p>
      <h3 className="font-bold">{ticket.title}</h3>
      <p>{ticket.sender}</p>
      <p className="whitespace-pre-wrap">{ticket.text}</p>
      {ticket.kind === "deletion" && <p className="text-xs text-muted">
        {ta ? "அடையாளத்தைச் சரிபார்க்கவும். கோரிக்கையை மூடினால் கணக்கு நீக்கப்படாது." :
          "Verify the requester’s identity. Closing this request leaves the account intact."}
      </p>}
      <button className="arena-btn" disabled={busy} onClick={() => run(async () => {
        await write("/api/admin/support", { kind: ticket.kind, id: ticket.id }, "PATCH");
        refresh();
      })}>{ta ? "கோரிக்கையை மூடு" : "Close request"}</button>
    </article>)}
  </div>;
}

export function AdminClient() {
  const { locale, currentUser, showToast } = useArena();
  const ta = locale === "ta";
  const [stats, setStats] = useState<Stats | null>(null);
  const [pendingPosts, setPendingPosts] = useState<PendingPost[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [tab, setTab] = useState<Tab>("pending");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOverview = () => {
    setLoading(true);
    setLoadError(false);
    void fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load admin data");
        const payload = (await response.json()) as {
          stats?: Stats;
          pendingPosts?: PendingPost[];
          reports?: ReportItem[];
          users?: AdminUser[];
        };
        setStats(payload.stats ?? null);
        setPendingPosts(Array.isArray(payload.pendingPosts) ? payload.pendingPosts : []);
        setReports(Array.isArray(payload.reports) ? payload.reports : []);
        setUsers(Array.isArray(payload.users) ? payload.users : []);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    void fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load admin data");
        const payload = (await response.json()) as {
          stats?: Stats;
          pendingPosts?: PendingPost[];
          reports?: ReportItem[];
          users?: AdminUser[];
        };
        if (!active) return;
        setStats(payload.stats ?? null);
        setPendingPosts(Array.isArray(payload.pendingPosts) ? payload.pendingPosts : []);
        setReports(Array.isArray(payload.reports) ? payload.reports : []);
        setUsers(Array.isArray(payload.users) ? payload.users : []);
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const reviewPost = async (id: string, action: "approve" | "reject") => {
    setBusyId(id);
    try {
      const response = await fetch(`/api/admin/posts/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) throw new Error("review failed");
      setPendingPosts((list) => list.filter((post) => post.id !== id));
      setStats((value) => value ? { ...value, pendingPosts: Math.max(0, value.pendingPosts - 1) } : value);
      showToast({ title: action === "approve" ? (ta ? "அனுமதிக்கப்பட்டது." : "Approved.") : (ta ? "நிராகரிக்கப்பட்டது." : "Rejected."), variant: "success" });
    } catch {
      showToast({ title: ta ? "மீண்டும் முயற்சிக்கவும்." : "Please try again.", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const reviewReport = async (id: string, status: "resolved" | "dismissed") => {
    setBusyId(id);
    try {
      const response = await fetch(`/api/admin/reports/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error("report update failed");
      setReports((list) => list.map((report) => report.id === id ? { ...report, status } : report));
      setStats((value) => value ? { ...value, openReports: Math.max(0, value.openReports - 1) } : value);
      showToast({ title: ta ? "புதுப்பிக்கப்பட்டது." : "Updated.", variant: "success" });
    } catch {
      showToast({ title: ta ? "மீண்டும் முயற்சிக்கவும்." : "Please try again.", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const updateUser = async (user: AdminUser, field: "suspended" | "verified") => {
    setBusyId(user.id);
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !user[field] }),
      });
      if (!response.ok) throw new Error("user update failed");
      setUsers((list) => list.map((entry) => entry.id === user.id ? { ...entry, [field]: !user[field] } : entry));
      showToast({ title: ta ? "புதுப்பிக்கப்பட்டது." : "Updated.", variant: "success" });
    } catch {
      showToast({ title: ta ? "மீண்டும் முயற்சிக்கவும்." : "Please try again.", variant: "error" });
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <section className="px-4 py-6 sm:px-0" aria-label={ta ? "ஏற்றுகிறது" : "Loading"}>
        <div className="h-6 w-28 animate-pulse rounded bg-[var(--surface-elevated)]" />
        <div className="mt-5 grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />)}
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="flex min-h-[50vh] flex-col items-center justify-center px-5 text-center">
        <ShieldCheck className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
        <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
          {ta ? "நிர்வாக தரவை ஏற்ற முடியவில்லை." : "Could not load admin data."}
        </p>
        <button type="button" onClick={loadOverview} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
          <RefreshCw className="h-4 w-4" />
          {ta ? "மீண்டும் முயற்சி" : "Try again"}
        </button>
      </section>
    );
  }

  const statCards = [
    { label: ta ? "பயனர்கள்" : "Users", value: stats?.users ?? 0, icon: Users },
    { label: ta ? "பதிவுகள்" : "Posts", value: stats?.posts ?? 0, icon: FileWarning },
    { label: ta ? "காத்திருக்கும்" : "Pending", value: stats?.pendingPosts ?? 0, icon: Ban },
    { label: ta ? "திறந்த புகார்கள்" : "Open reports", value: stats?.openReports ?? 0, icon: FileWarning },
  ];

  return (
    <section className="px-4 py-6 sm:px-0" aria-labelledby="admin-title">
      <h1 id="admin-title" className="flex items-center gap-2 text-xl font-semibold">
        <ShieldCheck className="h-5 w-5" />
        {ta ? "நிர்வாகம்" : "Admin"}
      </h1>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {statCards.map((card) => (
          <div key={card.label} className="wrap-anywhere rounded-xl border border-[var(--border)] p-3">
            <card.icon className="h-4 w-4 text-[var(--muted)]" />
            <p className="mt-2 text-2xl font-bold">{card.value}</p>
            <p className="text-xs text-[var(--muted)]">{card.label}</p>
          </div>
        ))}
      </div>

      <div className={`mt-5 grid ${ta ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-4"} border-b border-[var(--border)]`}>
        {([
          ["pending", ta ? "காத்திருப்பு" : "Pending"],
          ["reports", ta ? "புகார்கள்" : "Reports"],
          ["users", ta ? "பயனர்கள்" : "Users"],
          ["support", ta ? "உதவி" : "Support"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={`min-h-11 border-b-2 text-sm font-semibold ${ta ? "max-sm:text-xs" : ""} ${tab === value ? "border-foreground text-foreground" : "border-transparent text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "support" && <SupportInbox />}
      {tab === "pending" && (
        <div className="divide-y divide-[var(--border)]">
          {pendingPosts.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--muted)]">{ta ? "காத்திருக்கும் பதிவுகள் இல்லை." : "No pending posts."}</p>
          ) : pendingPosts.map((post) => (
            <article key={post.id} className="wrap-anywhere py-3">
              {post.mediaKind === "video" ? (
                <video controls playsInline src={post.mediaUrl} className="mb-2 max-h-80 w-full rounded-lg bg-black" />
              ) : post.mediaUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={post.mediaUrl} alt="" className="mb-2 max-h-80 w-full rounded-lg object-contain" />
              )}
              <p className="text-sm font-semibold">{pickLocalized(post.title, locale)}</p>
              <p className="text-sm wrap-anywhere">{pickLocalized(post.content, locale)}</p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {pickLocalized(post.authorName, locale)} · {post.sport ?? "other"} · {post.createdAt ? formatRelativeMinutes(post.createdAt, locale) : ""}
              </p>
              <div className="mt-2 flex gap-2">
                <button type="button" disabled={busyId === post.id} onClick={() => void reviewPost(post.id, "approve")} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-action px-3 text-sm font-semibold text-white disabled:opacity-50">
                  <Check className="h-4 w-4" />
                  {ta ? "அனுமதி" : "Approve"}
                </button>
                <button type="button" disabled={busyId === post.id} onClick={() => void reviewPost(post.id, "reject")} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-sm font-semibold disabled:opacity-50">
                  <X className="h-4 w-4" />
                  {ta ? "நிராகரி" : "Reject"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === "reports" && (
        <div className="divide-y divide-[var(--border)]">
          <button className="arena-btn my-2" disabled={busyId !== null} onClick={async () => {
            setBusyId("reports");
            try {
              const response = await fetch("/api/reports", { cache: "no-store" });
              if (!response.ok) throw Error();
              const payload = await response.json();
              setReports(payload.data);
              setStats(previous => previous && ({ ...previous, openReports: payload.openReports }));
            } catch {
              showToast({ title: ta ? "புகார்களை ஏற்ற முடியவில்லை." : "Could not refresh reports.", variant: "error" });
            } finally { setBusyId(null); }
          }}><RefreshCw size={16}/>{ta ? "புகார்களைப் புதுப்பி" : "Refresh reports"}</button>
          {reports.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--muted)]">{ta ? "புகார்கள் இல்லை." : "No reports."}</p>
          ) : reports.map((report) => (
            <article key={report.id} className="wrap-anywhere py-3">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{pickLocalized(report.reason, locale) || report.id}</p>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${report.status === "open" ? "bg-[#C8102E] text-white" : "bg-[var(--surface-elevated)] text-[var(--muted)]"}`}>
                  {report.status ?? "open"}
                </span>
              </div>
              {report.notes && <p className="mt-1 text-xs text-[var(--muted)]">{report.notes}</p>}
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                {report.targetType ?? "fixture"} · {report.fixtureId ?? ""} · {report.createdAt ? formatRelativeMinutes(report.createdAt, locale) : ""}
              </p>
              {report.status === "open" && (
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={busyId === report.id} onClick={() => void reviewReport(report.id, "resolved")} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-action px-3 text-sm font-semibold text-white disabled:opacity-50">
                    <Check className="h-4 w-4" />
                    {ta ? "தீர்த்தது" : "Resolve"}
                  </button>
                  <button type="button" disabled={busyId === report.id} onClick={() => void reviewReport(report.id, "dismissed")} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-sm font-semibold disabled:opacity-50">
                    <X className="h-4 w-4" />
                    {ta ? "நிராகரி" : "Dismiss"}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === "users" && (
        <div className="divide-y divide-[var(--border)]">
          {users.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--muted)]">{ta ? "பயனர்கள் இல்லை." : "No users."}</p>
          ) : users.map((user) => (
            <div key={user.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-action text-[10px] font-bold text-white">
                {user.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR"}
              </span>
              <div className="min-w-28 flex-1">
                <p className="truncate text-sm font-semibold">{user.displayName || user.email}</p>
                <p className="truncate text-xs text-[var(--muted)]">{user.email} · {user.role.replaceAll("_", " ")}</p>
              </div>
              {user.suspended && <span className="shrink-0 rounded-full bg-[#C8102E] px-2 py-0.5 text-[10px] font-bold uppercase text-white">{ta ? "நிறுத்தம்" : "Suspended"}</span>}
              {currentUser && currentUser.id !== user.id && (
                <button className="arena-btn text-xs" disabled={busyId === user.id} onClick={() => void updateUser(user, "verified")}>
                  {user.verified ? (ta ? "சரிபார்ப்பை நீக்கு" : "Remove verification") : (ta ? "சரிபார்" : "Verify")}
                </button>
              )}
              <button
                type="button"
                disabled={busyId === user.id || user.id === currentUser?.id}
                onClick={() => void updateUser(user, "suspended")}
                className="min-h-11 shrink-0 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                {user.id === currentUser?.id
                  ? (ta ? "நீங்கள்" : "You")
                  : user.suspended
                    ? (ta ? "மீட்டெடு" : "Unsuspend")
                    : (ta ? "நிறுத்து" : "Suspend")}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
