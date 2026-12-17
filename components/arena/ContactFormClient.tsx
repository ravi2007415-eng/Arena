"use client";

import React, { useState } from "react";
import { CheckCircle2, Mail, Send } from "lucide-react";

export function ContactFormClient() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [topic, setTopic] = useState("Organizer verification");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2 || contact.trim().length < 5 || message.trim().length < 10) {
      setError("Please fill your name, email/phone, and at least 10 characters in your message.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          contact: contact.trim(),
          topic,
          message: message.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        referenceId?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Could not send message right now.");
        return;
      }
      setReferenceId(json.referenceId ?? "ARENA-DESK");
      setName("");
      setContact("");
      setMessage("");
    } catch {
      setError("Network error while sending message.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {referenceId ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[#1F5C42] bg-[#1F5C42]/15 p-4 text-sm"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2FB373]" />
          <div>
            <p className="font-bold">Message received by Arena Support Desk</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Reference ID: <strong>{referenceId}</strong>. Our moderation and verification team will respond within 24–48 hours.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="contact-name" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              Your Name
            </label>
            <input
              id="contact-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Karthik R."
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="contact-info" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              Email or 10-digit Mobile Number
            </label>
            <input
              id="contact-info"
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="name@example.com or 10-digit mobile"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="contact-topic" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              Topic
            </label>
            <select
              id="contact-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            >
              <option>Organizer verification</option>
              <option>Correction to tournament date or venue</option>
              <option>Safety / misleading listing report</option>
              <option>Privacy or data grievance (DPDP)</option>
            </select>
          </div>

          <div>
            <label htmlFor="contact-message" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              Message
            </label>
            <textarea
              id="contact-message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Include tournament name, district, and details..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-sm"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-[var(--accent-crimson-text)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1F5C42] px-5 text-sm font-bold text-[#F4F1EA] disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Sending..." : "Send to Arena Desk"}
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
        <Mail className="h-4 w-4 text-[#2FB373]" />
        <span>Direct Grievance &amp; Support Email:</span>
        <a href="mailto:support@arena-tn.in" className="font-semibold underline">
          support@arena-tn.in
        </a>
      </div>
    </div>
  );
}
