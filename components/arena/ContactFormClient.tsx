"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Mail, Send } from "lucide-react";
import { useArena } from "../ArenaProvider";

const topics = [
  ["Organizer verification", "ஏற்பாட்டாளர் சரிபார்ப்பு"],
  ["Correction to a match notice", "போட்டி அறிவிப்பில் திருத்தம்"],
  ["Safety / misleading listing report", "பாதுகாப்பு அல்லது தவறான அறிவிப்பு குறித்த புகார்"],
  ["Privacy or data grievance (DPDP)", "தனியுரிமை அல்லது தரவு குறித்த புகார் (DPDP)"],
  ["Account deletion help", "கணக்கை நீக்க உதவி"],
];

export function ContactFormClient() {
  const { locale, setLocale } = useArena();
  useEffect(() => {
    const saved = document.cookie.match(/(?:^|;\s*)arena_locale=(ta|en)/)?.[1];
    if (saved === "ta" || saved === "en") setLocale(saved, true);
  }, [setLocale]);
  const ta = locale === "ta";
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [topic, setTopic] = useState("Organizer verification");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const deletion = topic === "Account deletion help";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if ((!deletion && name.trim().length < 2) || contact.trim().length < 5 || message.trim().length < 10) {
      setError(ta ? "விவரங்களைச் சரிபார்த்து குறைந்தது 10 எழுத்துகளில் செய்தியை எழுதவும்." :
        "Check your details and enter at least 10 characters in your message.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(deletion ? "/api/account/delete-request" : "/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deletion ? { identifier: contact.trim(), reason: message.trim(), source: "web" } : {
          name: name.trim(),
          contact: contact.trim(),
          topic,
          message: message.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        referenceId?: string;
        id?: string;
        error?: string;
      };
      const reference = deletion ? json.id : json.referenceId;
      if (!res.ok || !json.ok || !reference) {
        setError(ta ? (res.status === 400 ? "மின்னஞ்சல் அல்லது தொலைபேசி எண்ணைச் சரிபார்க்கவும்." :
          "செய்தியை அனுப்ப முடியவில்லை. மீண்டும் முயலவும்.") : json.error ?? "Could not send message right now.");
        return;
      }
      setReferenceId(reference);
      setName("");
      setContact("");
      setMessage("");
    } catch {
      setError(ta ? "இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்." : "Network error while sending message.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{ta ? "Arena உதவி மையம்" : "Contact Arena Support"}</h1>
      <p className="text-sm text-muted">{ta ? "போட்டி அறிவிப்புகள், கணக்கு அல்லது தனியுரிமை குறித்து உதவி தேவையா?" :
        "Questions about match notices, your account, or a privacy request?"}</p>
      {referenceId ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-link bg-link/10 p-4 text-sm"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2FB373]" />
          <div>
            <p className="font-bold">{ta ? "உங்கள் செய்தியைப் பெற்றோம்" : "Message received by Arena Support Desk"}</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {ta ? "கோரிக்கை எண்" : "Reference ID"}: <strong>{referenceId}</strong>. {referenceId.startsWith("DEL-")
                ? (ta ? "அடையாளச் சரிபார்ப்பு நிலுவையில் உள்ளது. உங்கள் கணக்கு நீக்கப்படவில்லை." :
                  "Your request is pending identity verification. Your account has not been deleted.")
                : (ta ? "மேலும் தொடர்புகொள்ள இந்த எண்ணைச் சேமிக்கவும்." : "Keep this reference for follow-up with the support team.")}
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {!deletion && <div>
            <label htmlFor="contact-name" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              {ta ? "உங்கள் பெயர்" : "Your Name"}
            </label>
            <input
              id="contact-name"
              maxLength={100}
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={ta ? "உதா. கார்த்திக்" : "e.g. Karthik R."}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
          </div>}

          <div>
            <label htmlFor="contact-info" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              {ta ? "மின்னஞ்சல் அல்லது 10 இலக்க கைப்பேசி எண்" : "Email or 10-digit Mobile Number"}
            </label>
            <input
              id="contact-info"
              maxLength={254}
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={ta ? "name@example.com அல்லது கைப்பேசி எண்" : "name@example.com or 10-digit mobile"}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="contact-topic" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              {ta ? "தலைப்பு" : "Topic"}
            </label>
            <select
              id="contact-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            >
              {topics.map(([en, tamil]) => <option key={en} value={en}>{ta ? tamil : en}</option>)}
            </select>
            {deletion && <p className="mt-2 text-xs text-muted">
              {ta ? "பதிவு செய்த மின்னஞ்சல் அல்லது எண்ணைப் பயன்படுத்தவும். இது உதவிக்கான கோரிக்கை மட்டுமே." :
                "Use the email or phone registered to your account. This requests help only."}
              {" "}<Link className="text-link underline" href="/delete-account">
                {ta ? "உள்நுழைந்து கடவுச்சொல் மூலம் கணக்கை நீக்கவும்." : "Sign in and delete your account with your password."}
              </Link>
            </p>}
          </div>

          <div>
            <label htmlFor="contact-message" className="mb-1 block text-xs font-semibold text-[var(--muted)]">
              {ta ? "செய்தி" : "Message"}
            </label>
            <textarea
              id="contact-message"
              maxLength={4000}
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={ta ? "உங்கள் கேள்வியை எழுதவும். கடவுச்சொல்லைச் சேர்க்க வேண்டாம்." : "Describe your request. Never include your password."}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-sm"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-[var(--accent-crimson-text)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-action px-5 text-sm font-bold text-white disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? (ta ? "அனுப்பப்படுகிறது…" : "Sending...") : (ta ? "உதவி மையத்திற்கு அனுப்பு" : "Send to Arena Desk")}
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
        <Mail className="h-4 w-4 text-[#2FB373]" />
        <span>{ta ? "உதவி மைய மின்னஞ்சல்:" : "Direct Grievance & Support Email:"}</span>
        <a href="mailto:support@arena-tn.in" className="font-semibold underline">
          support@arena-tn.in
        </a>
      </div>
      <nav className="flex flex-wrap gap-4 border-t border-line pt-3 text-xs text-muted">
        <Link href={`/${locale}`} className="hover:underline">{ta ? "முகப்பு" : "Home"}</Link>
        <Link href="/about" className="hover:underline">{ta ? "எங்களைப் பற்றி" : "About"}</Link>
        <Link href="/privacy" className="hover:underline">{ta ? "தனியுரிமை" : "Privacy"}</Link>
        <Link href="/terms" className="hover:underline">{ta ? "விதிமுறைகள்" : "Terms"}</Link>
      </nav>
    </div>
  );
}
