import type { Locale } from "./arena-types";

export function getTodayIsoIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function isUpcomingIST(dateIso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return false;
  return dateIso >= getTodayIsoIST();
}

export function getDaysLeftIST(targetDateIso: string, todayIso = getTodayIsoIST()): number {
  const target = new Date(`${targetDateIso}T00:00:00+05:30`);
  const today = new Date(`${todayIso}T00:00:00+05:30`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatCountdownLabel(
  targetDateIso: string,
  locale: Locale = "en",
  todayIso?: string
): string {
  const days = getDaysLeftIST(targetDateIso, todayIso ?? getTodayIsoIST());
  if (days < 0) {
    return locale === "ta" ? "முடிந்தது" : "Closed";
  }
  if (days === 0) {
    return locale === "ta" ? "இன்று முடிகிறது" : "Closes today";
  }
  if (days === 1) {
    return locale === "ta" ? "1 நாள் மீதம்" : "1d left";
  }
  return locale === "ta" ? `${days} நாட்கள் மீதம்` : `${days}d left`;
}
