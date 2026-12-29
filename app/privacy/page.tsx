import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Arena",
  description: "How Arena handles account, match notice and support information.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-8 text-sm leading-relaxed">
      <h1 className="text-2xl font-semibold">Privacy Policy</h1>
      <p className="text-xs text-[var(--muted)]">Last updated: December 29, 2026</p>

      <section className="space-y-2">
        <h2 className="text-base font-semibold">Information Arena handles</h2>
        <p className="text-[var(--muted)]">
          If you create an account, Arena stores the details needed to sign you in. Organizer
          posts, uploaded photos and videos, saved post IDs, support requests and reports are
          stored in the application database. Approved posts and their media are public.
          Pending uploads are available to their authors and administrators. Uploaded files
          retain their original metadata. Remove any private details, including location data,
          before sharing.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold">Browser preferences</h2>
        <p className="text-[var(--muted)]">
          Theme and language preferences may be saved in your browser. The English and Tamil
          feed routes can also set the page language.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold">Questions or deletion requests</h2>
        <p className="text-[var(--muted)]">
          Use the <Link href="/delete-account" className="font-semibold underline">account deletion page</Link>
          {" "}to submit a request, or <Link href="/contact" className="font-semibold underline">contact Arena</Link>.
        </p>
      </section>

      <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-4 text-sm text-[var(--muted)]">
        <Link href="/en">Home</Link>
        <Link href="/terms">Terms of Use</Link>
      </div>
    </main>
  );
}
