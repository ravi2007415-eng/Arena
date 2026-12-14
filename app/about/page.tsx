import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="px-3 pb-6 pt-3 sm:px-4">
      <div className="space-y-3 rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <h1 className="text-xl font-bold text-[var(--foreground)]">
          About Arena
        </h1>
        <p className="text-sm leading-relaxed text-[var(--foreground)]">
          Arena is a public fixture feed where athletes and clubs across all 38 districts of Tamil Nadu list and find local sports tournaments.
        </p>
        <p className="text-sm leading-relaxed text-[var(--foreground)]">
          Filter by sport, district, date, or nearby location, bookmark tournaments on your phone, and contact organizers directly.
        </p>
        <div className="border-t border-[var(--border)] pt-3">
          <Link
            href="/"
            className="inline-flex h-11 min-w-[44px] items-center rounded bg-[#C8102E] px-4 text-sm text-[#F4F1EA]"
          >
            View Tournaments
          </Link>
        </div>
      </div>
    </div>
  );
}
