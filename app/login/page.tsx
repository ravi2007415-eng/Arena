"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Ban,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Info,
  LogIn,
  PlusSquare,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import { useApp } from "@/components/AppProviders";
import { SAMPLE_TOURNAMENTS } from "@/lib/sample-data";

export default function LoginProfilePage() {
  const {
    savedIds,
    blockedPostIds,
    blockedOrganizerIds,
    unblockPost,
    unblockOrganizer,
    submitDeletionRequest,
  } = useApp();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [agreedTerms, setAgreedTerms] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteDone, setDeleteDone] = useState(false);

  const handleInAppDelete = (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") return;
    submitDeletionRequest({
      identifier: "In-app organizer session",
      reason: "Deleted inside Arena Profile",
      source: "in-app",
    });
    setDeleteDone(true);
    setDeleteConfirmText("");
  };

  return (
    <div className="space-y-5 px-3 pb-6 pt-3 sm:px-4">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1F5C42] text-[#F4F1EA]">
          <User className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-[var(--foreground)]">
            Profile &amp; Organizer Login
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Athletes browse freely. Organizers sign in to post notices.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded border-l-2 border-[#1F5C42] bg-[var(--surface)] px-3 py-2.5 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1F5C42]" />
        <p className="text-[var(--foreground)]">
          Phase 1 Preview: Supabase login connects in Phase 3.
        </p>
      </div>

      <section className="space-y-3 border-t border-[var(--border)] pt-4">
        <div className="grid grid-cols-2 gap-1.5 text-sm">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`h-11 rounded border transition ${
              mode === "signin"
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`h-11 rounded border transition ${
              mode === "signup"
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]"
            }`}
          >
            Create Account
          </button>
        </div>

        <div className="space-y-2.5 opacity-85">
          {mode === "signup" && (
            <input
              type="text"
              disabled
              placeholder="Organizer / Club Name (Phase 3)"
              className="h-11 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          )}
          <input
            type="email"
            disabled
            placeholder="Email address (Phase 3)"
            className="h-11 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          />
          <input
            type="password"
            disabled
            placeholder="Password (Phase 3)"
            className="h-11 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          />
          {mode === "signup" && (
            <label className="flex min-h-[44px] cursor-pointer items-start gap-2 text-xs text-[var(--foreground)]">
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#1F5C42]"
              />
              <span>
                I accept Arena&apos;s{" "}
                <Link href="/terms" className="underline">
                  Terms of Use
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
          )}
          <button
            type="button"
            disabled
            className="inline-flex h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--muted)]"
          >
            <LogIn className="h-4 w-4" />
            {mode === "signin" ? "Sign In (Phase 3)" : "Sign Up (Phase 3)"}
          </button>
        </div>
      </section>

      <section className="divide-y divide-[var(--border)] border-t border-b border-[var(--border)]">
        <ShortcutLink
          href="/saved"
          icon={<Bookmark className="h-4 w-4 text-[#F4F1EA]" />}
          title={`Saved Tournaments (${savedIds.length})`}
          subtitle="Stored on this device"
        />
        <ShortcutLink
          href="/post"
          icon={<PlusSquare className="h-4 w-4 text-[#F4F1EA]" />}
          title="Post Notice Preview"
          subtitle="Test form & 2 MB poster validation"
        />
        <ShortcutLink
          href="/admin"
          icon={<Shield className="h-4 w-4 text-[#F4F1EA]" />}
          title="Admin Desk"
          subtitle="Approval, verification, and reports"
        />
      </section>

      {/* Blocked Posts & Organizers Manager */}
      {(blockedPostIds.length > 0 || blockedOrganizerIds.length > 0) && (
        <section className="space-y-2.5 rounded border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-[#C8102E]" />
            <h2 className="text-sm font-bold text-[var(--foreground)]">
              Blocked Posts &amp; Organizers
            </h2>
          </div>

          <div className="divide-y divide-[var(--border)] text-xs">
            {blockedPostIds.map((postId) => {
              const found = SAMPLE_TOURNAMENTS.find((t) => t.id === postId);
              return (
                <div
                  key={postId}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="truncate text-[var(--foreground)]">
                    Post: {found?.title ?? postId}
                  </span>
                  <button
                    type="button"
                    onClick={() => unblockPost(postId)}
                    className="h-11 min-w-[44px] shrink-0 rounded border border-[var(--border)] px-3 text-xs text-[var(--foreground)]"
                  >
                    Unblock
                  </button>
                </div>
              );
            })}

            {blockedOrganizerIds.map((orgId) => {
              const found = SAMPLE_TOURNAMENTS.find(
                (t) => t.organizer_id === orgId
              );
              return (
                <div
                  key={orgId}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="truncate text-[var(--foreground)]">
                    Organizer: {found?.organizer_name ?? orgId}
                  </span>
                  <button
                    type="button"
                    onClick={() => unblockOrganizer(orgId)}
                    className="h-11 min-w-[44px] shrink-0 rounded border border-[var(--border)] px-3 text-xs text-[var(--foreground)]"
                  >
                    Unblock
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* In-App Account Deletion + Public Web Link */}
      <section className="space-y-2.5 rounded border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--foreground)]">
              Account &amp; Data Deletion
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Permanently delete your organizer account and notices inside the app or via web link.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setDeleteDone(false);
              setDeleteOpen((prev) => !prev);
            }}
            className="inline-flex h-11 min-w-[44px] items-center gap-1.5 rounded border border-[#C8102E] px-3 text-xs text-[#C8102E]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Account in App
          </button>

          <Link
            href="/delete-account"
            className="inline-flex h-11 min-w-[44px] items-center rounded border border-[var(--border)] px-3 text-xs text-[var(--foreground)]"
          >
            Web Deletion Page
          </Link>
        </div>

        {deleteOpen && (
          <div className="border-t border-[var(--border)] pt-3">
            {deleteDone ? (
              <div className="flex items-start gap-2 rounded border border-[#1F5C42] bg-[#1F5C42]/20 p-3 text-xs text-[var(--foreground)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  In-app account deletion confirmed. When Supabase Auth connects in Phase 3, this immediately deletes your profile, login, and uploaded notices.
                </span>
              </div>
            ) : (
              <form onSubmit={handleInAppDelete} className="space-y-2.5">
                <p className="text-xs text-[var(--muted)]">
                  Type <strong>DELETE</strong> below to confirm permanent account and notice deletion:
                </p>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="Type DELETE"
                  className="h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[#C8102E]"
                />
                <button
                  type="submit"
                  disabled={deleteConfirmText.trim().toUpperCase() !== "DELETE"}
                  className="inline-flex h-11 w-full items-center justify-center rounded bg-[#C8102E] text-xs text-[#F4F1EA] disabled:opacity-45"
                >
                  Confirm Permanent Deletion
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-1 text-sm text-[var(--muted)]">
        <Link href="/about" className="inline-flex min-h-[44px] items-center px-2 hover:underline">
          About
        </Link>
        <Link href="/contact" className="inline-flex min-h-[44px] items-center px-2 hover:underline">
          Contact
        </Link>
        <Link href="/privacy" className="inline-flex min-h-[44px] items-center px-2 hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="inline-flex min-h-[44px] items-center px-2 hover:underline">
          Terms
        </Link>
      </section>
    </div>
  );
}

function ShortcutLink({
  href,
  icon,
  title,
  subtitle,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-[56px] items-center justify-between py-3 transition hover:opacity-80"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1F5C42]">
          {icon}
        </span>
        <div>
          <p className="text-sm font-bold text-[var(--foreground)]">{title}</p>
          <p className="text-xs text-[var(--muted)]">{subtitle}</p>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
    </Link>
  );
}
