import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use | Arena",
  description: "Terms for sharing sports match notices on Arena.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
      <h1 className="text-2xl font-semibold">Terms of Use</h1>
      <p className="text-sm text-[var(--muted)]">Last updated: December 21, 2026</p>
      <ul className="list-disc space-y-3 pl-5 text-sm leading-relaxed">
        <li>Only sports match notices may be submitted to Arena.</li>
        <li>Organizers are responsible for accurate dates, locations, fees and contact details.</li>
        <li>Organizer submissions remain pending until reviewed and approved.</li>
        <li>Do not post misleading information, impersonation, spam, harassment or unsafe requests.</li>
      </ul>
      <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-4 text-sm text-[var(--muted)]">
        <Link href="/en">Home</Link>
        <Link href="/privacy">Privacy Policy</Link>
        <Link href="/delete-account">Delete Account</Link>
        <Link href="/contact">Contact Support</Link>
      </div>
    </main>
  );
}
