import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Arena",
  description:
    "How Arena handles organizer data, athlete preferences, location permissions, and DPDP data deletion requests.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">
            Privacy Policy
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Last updated: December 17, 2026 • Compliant with India DPDP Act 2023 principles
          </p>
        </div>

        <div className="space-y-4 text-sm leading-relaxed text-[var(--foreground)]">
          <section className="space-y-1">
            <h2 className="text-base font-bold">1. Data We Collect</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-[var(--muted)]">
              <li>
                <strong>UI Preferences:</strong> Theme and language settings (EN / தமிழ்) stay in your browser storage.
              </li>
              <li>
                <strong>Signed-In Accounts &amp; Bookmarks:</strong> Profiles, organizer posts, saved fixtures, blocks, and follow lists are stored securely in MongoDB Atlas.
              </li>
              <li>
                <strong>Optional Location:</strong> If you tap <em>Use my current location</em>, browser coordinates are used strictly to compute distances to Tamil Nadu venues and are never sold or shared for advertising.
              </li>
              <li>
                <strong>Safety Reports &amp; Audit Logs:</strong> Submitted reports and moderation actions are stored securely for community safety and dispute review.
              </li>
            </ul>
          </section>

          <section className="space-y-1">
            <h2 className="text-base font-bold">2. Data Retention &amp; Security</h2>
            <p className="text-[var(--muted)]">
              All traffic uses HTTPS TLS encryption. Ended tournament notices automatically drop from public upcoming discovery feeds after their event date (`Asia/Kolkata`). Arena never sells personal data or runs third-party ad trackers.
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="text-base font-bold">3. Account &amp; Data Deletion + Grievance Officer</h2>
            <p className="text-[var(--muted)]">
              Request immediate or 7-day permanent erasure via{" "}
              <Link href="/delete-account" className="font-semibold text-[var(--accent-crimson-text)] underline">
                /delete-account
              </Link>{" "}
              or contact our Grievance Officer at{" "}
              <a href="mailto:grievance@arena-tn.in" className="underline">
                grievance@arena-tn.in
              </a>
              .
            </p>
          </section>
        </div>

        <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <Link href="/" className="hover:underline">Home</Link>
          <Link href="/terms" className="hover:underline">Terms of Use</Link>
          <Link href="/contact" className="hover:underline">Contact Support</Link>
        </div>
      </div>
    </div>
  );
}
