import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline | Arena",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-12 text-center">
      <WifiOff className="h-9 w-9 text-[var(--muted)]" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-semibold">You are offline</h1>
      <p className="mt-2 max-w-sm text-sm text-[var(--muted)]">
        Check your mobile data or Wi-Fi connection, then try the match notice feed again.
      </p>
      <Link href="/en" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA]">
        Try Arena again
      </Link>
    </main>
  );
}
