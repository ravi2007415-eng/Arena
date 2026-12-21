import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Arena | Sports Match Notices",
  description: "Arena helps people find and share sports match notices across Tamil Nadu.",
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 py-8">
      <h1 className="text-2xl font-semibold">About Arena</h1>
      <p className="text-sm leading-relaxed text-[var(--muted)]">
        Arena is a bilingual place to find and share sports match notices across Tamil Nadu.
        Organizers can submit a notice for review, and approved notices appear in the feed.
      </p>
      <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-4 text-sm">
        <Link href="/en" className="font-semibold text-[var(--accent-green)]">Open the feed</Link>
        <Link href="/contact" className="text-[var(--muted)]">Contact Arena</Link>
        <Link href="/privacy" className="text-[var(--muted)]">Privacy</Link>
        <Link href="/terms" className="text-[var(--muted)]">Terms</Link>
      </div>
    </main>
  );
}
