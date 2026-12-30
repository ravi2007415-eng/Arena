import type { Metadata } from "next";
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
        <ContactFormClient />
      </div>
    </div>
  );
}
