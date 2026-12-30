"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, ExternalLink, IdCard, Lock, Share2, Trophy, X } from "lucide-react";
import { profileLinks, type PlayerCardData } from "@/lib/player-profile";
import { profileQR } from "@/lib/profile-qr";
import { useArena } from "../ArenaProvider";

export function ProfileDialog({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { locale } = useArena();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={label} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}
    className="m-auto max-h-[90dvh] w-[min(92vw,26rem)] rounded-2xl bg-background text-inherit shadow-xl backdrop:bg-black/65">
    <div className="p-4 pt-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="wrap-anywhere font-bold">{label}</h2>
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-soft"
          aria-label={locale === "ta" ? "மூடு" : "Close"} onClick={close}><X size={20}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function ProfileAvatar({ name, src, children }: { name: string; src?: string; children: ReactNode }) {
  const { locale } = useArena();
  const [open, setOpen] = useState(false);
  if (!src) return children;
  const label = locale === "ta" ? `${name} · சுயவிவரப் படம்` : `${name} · Profile photo`;
  return <>
    <button type="button" aria-haspopup="dialog" aria-label={label} className="shrink-0 rounded-full" onClick={() => setOpen(true)}>
      {children}
    </button>
    {open && <ProfileDialog label={label} close={() => setOpen(false)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={name} className="mx-auto aspect-square w-full rounded-xl object-contain"/>
    </ProfileDialog>}
  </>;
}

export function ShareProfile({ id, displayName, private: locked }: { id: string; displayName: string; private?: boolean }) {
  const { locale } = useArena();
  const ta = locale === "ta";
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const label = ta ? "சுயவிவரத்தைப் பகிர்" : "Share profile";
  const qr = url && profileQR(url);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(ta ? "இணைப்பு நகலெடுக்கப்பட்டது." : "Link copied.");
    } catch {
      input.current?.select();
      setMessage(ta ? "தேர்ந்தெடுத்த இணைப்பை நகலெடுக்கவும்." : "Copy the selected link.");
    }
  }
  async function share() {
    try {
      await navigator.share({ title: displayName, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  }
  return <>
    <button className="arena-btn flex-1" type="button" aria-haspopup="dialog" onClick={() => {
      setMessage("");
      setUrl(`${window.location.origin}/${locale}/u/${encodeURIComponent(id)}`);
    }}><Share2 size={16} className="shrink-0"/>{label}</button>
    {url && <ProfileDialog label={label} close={() => setUrl("")}>
      <p className="text-center text-lg font-bold wrap-anywhere">{displayName}</p>
      {qr && <svg role="img" aria-label={ta ? "சுயவிவர QR குறியீடு" : "Profile QR code"} viewBox="-4 -4 45 45"
        shapeRendering="crispEdges" className="mx-auto my-3 w-full max-w-[225px] rounded-xl bg-white">
        <path fill="#000" d={qr.map((row, y) => row.map((bit, x) => bit ? `M${x} ${y}h1v1h-1z` : "").join("")).join("")}/>
      </svg>}
      {locked && <p className="mb-2 text-sm text-muted"><Lock size={14} className="mr-1 inline"/>
        {ta ? "அனுமதிக்கப்பட்டவர்கள் மட்டுமே பதிவுகளைப் பார்க்கலாம்." : "Only approved followers can see your posts."}</p>}
      <input ref={input} aria-label={ta ? "சுயவிவர இணைப்பு" : "Profile link"} className="arena-field" readOnly value={url} onFocus={e => e.target.select()}/>
      <div className="arena-row mt-3">
        <button type="button" onClick={copy} className="arena-btn flex-1"><Copy size={16}/>{ta ? "நகலெடு" : "Copy link"}</button>
        {typeof navigator.share === "function" && <button type="button" onClick={share} className="arena-btn flex-1 bg-action text-white">
          <Share2 size={16}/>{ta ? "பகிர்" : "Share"}</button>}
      </div>
      <p className="mt-2 text-sm text-link" role="status">{message}</p>
    </ProfileDialog>}
  </>;
}

type CardField = "sports" | "position" | "achievements" | "registrations";

export function PlayerCard({ profile, omit = [] }: { profile: PlayerCardData; omit?: CardField[] }) {
  const { locale } = useArena();
  const ta = locale === "ta";
  const links = profileLinks(profile.links) ?? [];
  const fields = [
    [ta ? "விளையாட்டுகள்" : "Sports", profile.sports, "sports"],
    [ta ? "ஆடும் நிலை" : "Position", profile.position, "position"],
    [ta ? "அணி / கிளப்" : "Team / club", profile.team, "other"],
    [ta ? "அனுபவம்" : "Experience", profile.experience, "other"],
  ].filter(([, value, key]) => value && !omit.includes(key as CardField));
  const showAchievements = profile.achievements && !omit.includes("achievements");
  const showRegistrations = !omit.includes("registrations");
  const empty = !fields.length && !showAchievements && !showRegistrations && !links.length;
  if (empty) return null;
  return <section className="my-4 overflow-hidden rounded-2xl border border-line text-sm wrap-anywhere">
    <header className="arena-row justify-between bg-soft px-4 py-3">
      <h2 className="inline-flex items-center gap-2 font-bold"><IdCard className="text-link" size={20}/>{ta ? "வீரர் அட்டை" : "Player card"}</h2>
      {profile.available && <span className="text-xs font-semibold text-link">{ta ? "விளையாடத் தயார்" : "Available to play"}</span>}
    </header>
    <div className="space-y-3 p-4">
      {!!fields.length && <dl className="grid grid-cols-2 gap-3">{fields.map(([label, value]) =>
        <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl>}
      {showAchievements && <div>
        <h3 className="mb-1 flex items-center gap-1.5 text-xs text-muted"><Trophy size={14}/>{ta ? "சாதனைகள்" : "Achievements"}</h3>
        <p className="whitespace-pre-line leading-relaxed">{profile.achievements}</p>
      </div>}
      {showRegistrations && <p className="flex items-center justify-between gap-3 text-muted">{ta ? "போட்டிப் பதிவுகள்" : "Match registrations"}
        <strong className="text-foreground tabular-nums">{profile.registrations ?? 0}</strong></p>}
      {!!links.length && <ul className="divide-y divide-line border-t border-line">
        {links.map(url => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" dir="ltr"
          className="flex min-h-11 items-center justify-between gap-2 font-semibold text-link hover:underline">
          <span>{new URL(url).hostname}<span className="font-normal">{new URL(url).pathname === "/" ? "" : new URL(url).pathname}</span></span>
          <ExternalLink size={15} className="shrink-0"/>
        </a></li>)}
      </ul>}
    </div>
  </section>;
}
