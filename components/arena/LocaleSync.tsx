"use client";

import { useEffect } from "react";
import type { Locale } from "@/lib/arena-types";
import { useArena } from "../ArenaProvider";

export function LocaleSync({ locale }: { locale: Locale }) {
  const { locale: currentLocale, setLocale } = useArena();

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      document.cookie = `arena_locale=${locale}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore cookie write failure in restricted contexts
    }
    if (currentLocale !== locale) {
      setLocale(locale, true);
    }
  }, [locale, currentLocale, setLocale]);

  return null;
}
