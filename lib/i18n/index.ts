import enAdmin from "@/locales/en/admin.json";
import enCommon from "@/locales/en/common.json";
import enFixtures from "@/locales/en/fixtures.json";
import enNavigation from "@/locales/en/navigation.json";
import enNotifications from "@/locales/en/notifications.json";
import enSocial from "@/locales/en/social.json";
import enSports from "@/locales/en/sports.json";
import enTeams from "@/locales/en/teams.json";
import enTournaments from "@/locales/en/tournaments.json";
import enValidation from "@/locales/en/validation.json";
import taAdmin from "@/locales/ta/admin.json";
import taCommon from "@/locales/ta/common.json";
import taFixtures from "@/locales/ta/fixtures.json";
import taNavigation from "@/locales/ta/navigation.json";
import taNotifications from "@/locales/ta/notifications.json";
import taSocial from "@/locales/ta/social.json";
import taSports from "@/locales/ta/sports.json";
import taTeams from "@/locales/ta/teams.json";
import taTournaments from "@/locales/ta/tournaments.json";
import taValidation from "@/locales/ta/validation.json";
import type { Locale, LocalizedText } from "@/lib/arena-types";

export const DICTIONARIES = {
  en: {
    common: enCommon,
    navigation: enNavigation,
    fixtures: enFixtures,
    sports: enSports,
    teams: enTeams,
    tournaments: enTournaments,
    notifications: enNotifications,
    social: enSocial,
    validation: enValidation,
    admin: enAdmin,
  },
  ta: {
    common: taCommon,
    navigation: taNavigation,
    fixtures: taFixtures,
    sports: taSports,
    teams: taTeams,
    tournaments: taTournaments,
    notifications: taNotifications,
    social: taSocial,
    validation: taValidation,
    admin: taAdmin,
  },
} as const;

export type Namespace = keyof typeof DICTIONARIES.en;

export function isValidLocale(value: string | undefined | null): value is Locale {
  return value === "en" || value === "ta";
}

export function normalizeLocale(value: string | undefined | null): Locale {
  return value === "ta" ? "ta" : "en";
}

export function getDictionary(locale: Locale) {
  return DICTIONARIES[locale];
}

export function translate(
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>
): string {
  const [namespace, ...rest] = key.split(".");
  const leaf = rest.join(".");
  const dict = DICTIONARIES[locale] as Record<string, Record<string, string>>;
  const fallbackDict = DICTIONARIES.en as Record<
    string,
    Record<string, string>
  >;

  let raw =
    dict[namespace]?.[leaf] ??
    fallbackDict[namespace]?.[leaf] ??
    key;

  if (vars) {
    for (const [varName, value] of Object.entries(vars)) {
      raw = raw.replaceAll(`{${varName}}`, String(value));
    }
  }
  return raw;
}

export function pickLocalized(
  text: LocalizedText | string | undefined,
  locale: Locale
): string {
  if (!text) return "";
  if (typeof text === "string") return text;
  return text[locale] || text.en;
}

export function formatLocaleDate(isoDate: string, locale: Locale): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatLocaleWeekday(isoDate: string, locale: Locale): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    weekday: "short",
  }).format(date);
}

export function formatLocaleTime(time24: string, locale: Locale): string {
  const [hh, mm] = time24.split(":").map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return time24;
  const date = new Date(2026, 0, 1, hh, mm);
  return new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatRelativeMinutes(isoTimestamp: string, locale: Locale): string {
  const diffSec = Math.round((Date.now() - new Date(isoTimestamp).getTime()) / 1000);
  if (Number.isNaN(diffSec)) return isoTimestamp;
  const rtf = new Intl.RelativeTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    numeric: "auto",
  });
  if (Math.abs(diffSec) < 60) return rtf.format(-diffSec, "second");
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return rtf.format(-diffMin, "minute");
  const diffHr = Math.round(diffMin / 60);
  if (Math.abs(diffHr) < 24) return rtf.format(-diffHr, "hour");
  const diffDays = Math.round(diffHr / 24);
  return rtf.format(-diffDays, "day");
}

export function localizePath(path: string, locale: Locale): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const withoutLocale = clean.replace(/^\/(en|ta)(?=\/|$)/, "") || "/";
  if (withoutLocale === "/") return `/${locale}`;
  return `/${locale}${withoutLocale}`;
}

export function stripLocalePrefix(pathname: string): string {
  const stripped = pathname.replace(/^\/(en|ta)(?=\/|$)/, "");
  return stripped || "/";
}

export function auditTranslations(): {
  missingInTa: string[];
  missingInEn: string[];
  interpolationMismatches: string[];
} {
  const missingInTa: string[] = [];
  const missingInEn: string[] = [];
  const interpolationMismatches: string[] = [];

  const namespaces = Object.keys(DICTIONARIES.en) as Namespace[];
  for (const ns of namespaces) {
    const enObj = DICTIONARIES.en[ns] as Record<string, string>;
    const taObj = DICTIONARIES.ta[ns] as Record<string, string>;

    for (const key of Object.keys(enObj)) {
      if (!(key in taObj) || !taObj[key].trim()) {
        missingInTa.push(`${ns}.${key}`);
      } else {
        const enVars = [...enObj[key].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
        const taVars = [...taObj[key].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
        if (JSON.stringify(enVars) !== JSON.stringify(taVars)) {
          interpolationMismatches.push(`${ns}.${key}`);
        }
      }
    }

    for (const key of Object.keys(taObj)) {
      if (!(key in enObj)) {
        missingInEn.push(`${ns}.${key}`);
      }
    }
  }

  return { missingInTa, missingInEn, interpolationMismatches };
}
