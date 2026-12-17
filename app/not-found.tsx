import type { Metadata } from "next";
import Link from "next/link";
import { Search, Trophy } from "lucide-react";

export const metadata: Metadata = {
  title: "Fixture Not Found | Arena",
  robots: { index: false, follow: false },
};

const POPULAR_DISTRICTS = [
  { id: "chennai", label: "Chennai" },
  { id: "coimbatore", label: "Coimbatore" },
  { id: "erode", label: "Erode" },
  { id: "madurai", label: "Madurai" },
  { id: "salem", label: "Salem" },
  { id: "trichy", label: "Trichy" },
];

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[75vh] max-w-xl flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C8102E]/15 text-[var(--accent-crimson-text)]">
          <Trophy className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--muted)]">
            404 • Arena Tamil Nadu
          </p>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">
            This fixture doesn&apos;t exist
          </h1>
          <p className="text-sm text-[var(--muted)]">
            The tournament or match may have finished, been removed by moderators, or moved to a new schedule.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/en"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1F5C42] px-5 text-sm font-bold text-[#F4F1EA]"
          >
            Back to Home Feed
          </Link>
          <Link
            href="/en/fixtures"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-5 text-sm font-semibold text-[var(--foreground)]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Search Upcoming Fixtures
          </Link>
        </div>

        <div className="border-t border-[var(--border)] pt-4">
          <p className="mb-2 text-xs font-semibold text-[var(--muted)]">
            Browse popular districts
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {POPULAR_DISTRICTS.map((d) => (
              <Link
                key={d.id}
                href={`/en/fixtures?district=${d.id}`}
                className="inline-flex min-h-[36px] items-center rounded-full border border-[var(--border)] bg-[var(--background)] px-3 text-xs font-semibold text-[var(--foreground)] hover:border-[#2FB373]"
              >
                {d.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
