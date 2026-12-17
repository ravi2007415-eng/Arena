import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline | Arena",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8">
        <WifiOff className="mx-auto h-10 w-10 text-[var(--accent-crimson-text)]" aria-hidden="true" />
        <h1 className="text-xl font-bold text-[var(--foreground)]">You are offline</h1>
        <p className="text-sm text-[var(--muted)]">
          Check your mobile data or Wi-Fi connection. Your saved fixtures remain accessible locally once loaded.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            href="/en"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#1F5C42] px-4 text-sm font-bold text-[#F4F1EA]"
          >
            Try Home
          </Link>
          <Link
            href="/en/saved"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold"
          >
            View Saved
          </Link>
        </div>
      </div>
    </main>
  );
}
