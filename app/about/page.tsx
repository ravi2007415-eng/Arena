import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Arena | Tamil Nadu Sports Hub",
  description:
    "How Arena helps athletes, teams, and clubs across all 38 districts of Tamil Nadu discover verified sports tournaments and live fixtures.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-2xl font-bold text-[var(--foreground)]">
          About Arena
        </h1>
        <p className="text-sm leading-relaxed text-[var(--foreground)]">
          Arena is a bilingual (English &amp; தமிழ்) Tamil Nadu sports discovery network helping athletes, parents, coaches, and clubs find upcoming local, district, and state tournaments across all 38 districts.
        </p>
        <p className="text-sm leading-relaxed text-[var(--foreground)]">
          Every public tournament submission passes moderator review before appearing in listings. Verified badges are granted only after club/association checks and organizer phone confirmation.
        </p>

        <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 text-xs text-[var(--muted)]">
          <p className="font-bold text-[var(--foreground)]">How Arena verifies tournaments</p>
          <p>
            1. Organizer contact verification → 2. District venue and schedule check → 3. Admin audit log recorded with verification timestamp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border)] pt-4">
          <Link
            href="/en"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#1F5C42] px-5 text-sm font-bold text-[#F4F1EA]"
          >
            Explore Sports Feed
          </Link>
          <Link href="/contact" className="text-xs font-semibold text-[var(--muted)] hover:underline">
            Contact Desk
          </Link>
          <Link href="/privacy" className="text-xs font-semibold text-[var(--muted)] hover:underline">
            Privacy Policy
          </Link>
          <Link href="/terms" className="text-xs font-semibold text-[var(--muted)] hover:underline">
            Terms of Use
          </Link>
        </div>
      </div>
    </div>
  );
}
