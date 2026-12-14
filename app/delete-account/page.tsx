"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppProviders";

export default function DeleteAccountPage() {
  const { submitDeletionRequest } = useApp();

  const [identifier, setIdentifier] = useState("");
  const [reason, setReason] = useState("No longer organizing tournaments");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (identifier.trim().length < 5) {
      setError("Enter your registered email address or 10-digit phone number.");
      return;
    }
    if (!confirmed) {
      setError("Please confirm permanent account and data deletion.");
      return;
    }
    setError(null);
    submitDeletionRequest({
      identifier: identifier.trim(),
      reason,
      source: "web",
    });
    setSubmitted(true);
  };

  return (
    <div className="space-y-4 px-3 pb-6 pt-3 sm:px-4">
      <div className="space-y-2 rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <h1 className="text-xl font-bold text-[var(--foreground)]">
          Delete Account &amp; Data
        </h1>
        <p className="text-sm leading-relaxed text-[var(--foreground)]">
          Use this page to permanently delete your Arena organizer account and associated data—even if you no longer have the Android app installed.
        </p>

        <div className="space-y-2 border-t border-[var(--border)] pt-3 text-sm">
          <p className="font-bold text-[var(--foreground)]">
            What is permanently deleted
          </p>
          <ul className="list-disc space-y-1 pl-5 text-[var(--muted)]">
            <li>Your organizer login account and profile (name, email, phone).</li>
            <li>All tournament notices and uploaded poster images you created.</li>
          </ul>
          <p className="text-xs text-[var(--muted)]">
            Saved bookmarks and blocked lists are stored only on your device and can be cleared anytime from browser or app storage.
          </p>
        </div>

        {submitted ? (
          <div className="flex items-start gap-2 rounded border border-[#1F5C42] bg-[#1F5C42]/20 p-3 text-sm text-[var(--foreground)]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">Deletion request submitted</p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Your request for <strong>{identifier}</strong> has been recorded. Accounts and uploaded notices are deleted permanently within 7 days (instant deletion activates when Supabase Auth connects in Phase 3).
              </p>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 border-t border-[var(--border)] pt-3"
          >
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">
                Registered Email or Phone Number
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or 98400 12345"
                className="h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">
                Reason (optional)
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
              >
                <option>No longer organizing tournaments</option>
                <option>Created a duplicate account</option>
                <option>Privacy concerns</option>
                <option>Other</option>
              </select>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-xs text-[var(--foreground)]">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#C8102E]"
              />
              <span>
                I understand this permanently deletes my account, profile, and tournament posters and cannot be undone.
              </span>
            </label>

            {error && <p className="text-xs text-[#C8102E]">{error}</p>}

            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded bg-[#C8102E] text-sm text-[#F4F1EA] transition hover:opacity-90"
            >
              <Trash2 className="h-4 w-4" />
              Request Permanent Account Deletion
            </button>
          </form>
        )}

        <div className="border-t border-[var(--border)] pt-3 text-xs">
          <Link href="/privacy" className="text-[var(--muted)] hover:underline">
            Read Arena Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  );
}
