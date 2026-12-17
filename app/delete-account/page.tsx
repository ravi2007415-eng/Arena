"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Trash2 } from "lucide-react";
import { useArena } from "@/components/ArenaProvider";

export default function DeleteAccountPage() {
  const { showToast, deleteCurrentUserAccount, currentUser } = useArena();

  const [identifier, setIdentifier] = useState("");
  const [reason, setReason] = useState("No longer organizing tournaments");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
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
    setSubmitting(true);
    try {
      const res = await fetch("/api/account/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          reason,
          source: "web",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Unable to log deletion request.");
        return;
      }

      if (currentUser) {
        deleteCurrentUserAccount();
      } else {
        showToast({
          title: `Deletion request logged (${json.id ?? "queued"})`,
          variant: "info",
        });
      }
      setReferenceId(json.id ?? "queued");
    } catch {
      setError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-2xl font-bold text-[var(--foreground)]">
          Delete Account &amp; Data
        </h1>
        <p className="text-sm leading-relaxed text-[var(--foreground)]">
          Use this page to request permanent deletion of your Arena organizer account and associated listings from any browser.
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
            Theme and language preferences stay local to your browser and can be cleared anytime.
          </p>
        </div>

        {referenceId ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[#1F5C42] bg-[#1F5C42]/20 p-4 text-sm text-[var(--foreground)]"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2FB373]" />
            <div>
              <p className="font-bold">Deletion request queued (Ref: {referenceId})</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Your request for <strong>{identifier}</strong> has been logged. Signed-in accounts are removed immediately, and verified web requests are permanently erased within 7 days under India DPDP guidelines.
              </p>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 border-t border-[var(--border)] pt-4"
          >
            <div>
              <label htmlFor="delete-identifier" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
                Registered Email or Phone Number
              </label>
              <input
                id="delete-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or 10-digit mobile"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)]"
              />
            </div>

            <div>
              <label htmlFor="delete-reason" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
                Reason (optional)
              </label>
              <select
                id="delete-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)]"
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

            {error && (
              <p className="text-xs font-semibold text-[var(--accent-crimson-text)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] text-sm font-bold text-[#F4F1EA] transition hover:opacity-90 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              {submitting ? "Submitting..." : "Request Permanent Account Deletion"}
            </button>
          </form>
        )}

        <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <Link href="/" className="hover:underline">Home</Link>
          <Link href="/privacy" className="hover:underline">Read Arena Privacy Policy</Link>
          <Link href="/contact" className="hover:underline">Contact Support</Link>
        </div>
      </div>
    </div>
  );
}
