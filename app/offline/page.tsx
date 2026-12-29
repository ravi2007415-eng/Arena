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
      <h1 className="mt-4 text-xl font-semibold">You are offline · இணைப்பு இல்லை</h1>
      <p className="mt-2 max-w-sm text-sm text-[var(--muted)]">
        Check your mobile data or Wi-Fi connection, then try Arena again.
      </p>
      <p lang="ta" className="mt-1 max-w-sm text-sm text-[var(--muted)]">
        உங்கள் மொபைல் டேட்டா அல்லது Wi-Fi இணைப்பைச் சரிபார்த்து, மீண்டும் Arena-ஐ முயற்சிக்கவும்.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link href="/en" className="inline-flex min-h-11 items-center rounded-lg bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA]">
          Try Arena again
        </Link>
        <Link href="/ta" lang="ta" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
          மீண்டும் முயற்சி
        </Link>
      </div>
      <p className="mt-4 max-w-sm text-xs text-[var(--muted)]">
        Pages you opened earlier may still be available offline. New posts, messages and stories need a connection.
      </p>
    </main>
  );
}
