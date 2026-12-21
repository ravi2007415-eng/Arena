import type { Metadata } from "next";
import Link from "next/link";
import { Home } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found | Arena",
  robots: { index: false, follow: false },
};

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">Arena</p>
      <h1 className="mt-3 text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-[var(--muted)]">
        This page may have moved or is no longer available.
      </p>
      <Link
        href="/en"
        className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA]"
      >
        <Home className="h-4 w-4" aria-hidden="true" />
        Back to Arena
      </Link>
    </main>
  );
}
