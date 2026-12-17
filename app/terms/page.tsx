import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use & Community Guidelines | Arena",
  description:
    "Rules for posting tournaments, verification standards, safety moderation, and fair conduct on Arena.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">
            Terms of Use &amp; Community Guidelines
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Last updated: December 17, 2026
          </p>
        </div>

        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--foreground)]">
          <li>
            <strong>Acceptance Required:</strong> Organizers must accept these Terms before creating listings or team notices.
          </li>
          <li>
            <strong>Prohibited Content:</strong> Fake tournaments, misleading entry fees or prizes, impersonation, spam, duplicate notices, harassment, or unsafe solicitations are strictly prohibited.
          </li>
          <li>
            <strong>Pre-Approval Moderation:</strong> All new or edited notices stay hidden in <em>Pending</em> status until reviewed and approved by an Arena moderator.
          </li>
          <li>
            <strong>Verification Standard:</strong> The Verified badge is awarded only after phone verification and club/association review recorded in the admin audit log.
          </li>
          <li>
            <strong>Event Responsibility:</strong> Organizers remain responsible for accurate match timings, fees, rules, and venues. Athletes should verify schedules prior to travel.
          </li>
        </ul>

        <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <Link href="/" className="hover:underline">Home</Link>
          <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
          <Link href="/delete-account" className="hover:underline">Delete Account</Link>
          <Link href="/contact" className="hover:underline">Contact Support</Link>
        </div>
      </div>
    </div>
  );
}
