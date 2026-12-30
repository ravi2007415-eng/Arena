"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useArena } from "@/components/ArenaProvider";

export default function CinemaIntroPage() {
  const { locale } = useArena();
  const router = useRouter();
  const ta = locale === "ta";
  const [showMain, setShowMain] = useState(false);

  useEffect(() => {
    // 7-second intro sequence, then transition
    const t = setTimeout(() => setShowMain(true), 7000);
    return () => clearTimeout(t);
  }, [locale, router]);

  if (!showMain) {
    return (
      <div className="min-h-screen w-full bg-black dark:bg-navy flex items-center justify-center">
        <div className="text-center relative overflow-hidden">
          <div className="text-4xl md:text-5xl font-light tracking-wider mb-8 text-[--intro-color,#00d4ff]">
            CINE PHIL
          </div>
          <div className="text-2xl md:text-3xl font-medium text-[var(--muted)] mb-8">
            ENTERING
          </div>
          <div className="w-64 h-64 bg-[circle] opacity-20 animate-pulse" />
        </div>
      </div>
    );
  }

  // Transition to main app
  useEffect(() => {
    if (showMain) {
      const timeout = setTimeout(() => {
        router.replace(locale === "ta" ? "/ta" : "/en");
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [showMain, locale, router]);

  return null;
}