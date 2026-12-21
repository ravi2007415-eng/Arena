"use client";

import Link from "next/link";
import { Compass } from "lucide-react";
import { useArena } from "../ArenaProvider";

export function ExploreClient() {
  const { locale } = useArena();
  const ta = locale === "ta";
  return (
    <section className="px-4 py-8 sm:px-0" aria-labelledby="explore-title">
      <h1 id="explore-title" className="text-xl font-semibold">{ta ? "போட்டி அறிவிப்புகளை ஆராயுங்கள்" : "Explore match notices"}</h1>
      <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
        <Compass className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
        <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
          {ta ? "புதிய போட்டி அறிவிப்புகள் பகிரப்பட்டதும் இங்கே தோன்றும்." : "New match notices will appear here as they are shared."}
        </p>
        <Link href={`/${locale}`} className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
          {ta ? "முகப்புக்குச் செல்" : "Go to Home"}
        </Link>
      </div>
    </section>
  );
}
