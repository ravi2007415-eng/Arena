import type { Metadata } from "next";
import Link from "next/link";
import { ContactFormClient } from "@/components/arena/ContactFormClient";

export const metadata: Metadata = {
  title: "Contact Arena Support | Arena",
  description:
    "Contact Arena about match notices, your account or privacy requests.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">
            Contact Arena Support
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
            Questions about match notices, your account, or a privacy request?
          </p>
        </div>

        <ContactFormClient />

        <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <Link href="/" className="hover:underline">Home</Link>
          <Link href="/about" className="hover:underline">About</Link>
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <Link href="/terms" className="hover:underline">Terms</Link>
        </div>
      </div>
    </div>
  );
}
