import { TAMIL_NADU_DISTRICTS } from "./constants";
import type { DateFilterPreset, Tournament } from "./types";

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isUpcomingTournament(tournament: Tournament, todayIso = getTodayIsoDate()): boolean {
  return tournament.start_date >= todayIso;
}

export function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getDaysUntil(isoDate: string, todayIso = getTodayIsoDate()): number {
  const [ty, tm, td] = todayIso.split("-").map(Number);
  const [y, m, d] = isoDate.split("-").map(Number);
  const today = new Date(ty, tm - 1, td).getTime();
  const target = new Date(y, m - 1, d).getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function matchesDatePreset(
  tournament: Tournament,
  preset: DateFilterPreset,
  todayIso = getTodayIsoDate()
): boolean {
  if (preset === "all") return true;
  const daysToStart = getDaysUntil(tournament.start_date, todayIso);
  if (preset === "this_week") return daysToStart >= 0 && daysToStart <= 7;
  if (preset === "this_month") return daysToStart >= 0 && daysToStart <= 30;
  if (preset === "open_registration") return tournament.last_register_date >= todayIso;
  return true;
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getDistrictCoordinates(districtName: string): { lat: number; lng: number } | null {
  const found = TAMIL_NADU_DISTRICTS.find(
    (d) => d.name.toLowerCase() === districtName.toLowerCase()
  );
  return found ? { lat: found.lat, lng: found.lng } : null;
}

export function getDistanceToDistrictKm(
  userLocation: { lat: number; lng: number } | null,
  districtName: string
): number | null {
  if (!userLocation) return null;
  const coords = getDistrictCoordinates(districtName);
  if (!coords) return null;
  return Math.round(haversineKm(userLocation.lat, userLocation.lng, coords.lat, coords.lng));
}

export function buildMapUrl(tournament: Tournament): string {
  if (tournament.map_link) {
    try {
      const parsed = new URL(tournament.map_link);
      if (parsed.protocol === "https:" && !parsed.username && !parsed.password) {
        return parsed.toString();
      }
    } catch {
      // Fall back to Google Maps query below
    }
  }
  const query = encodeURIComponent(`${tournament.venue}, ${tournament.district}, Tamil Nadu`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function buildWhatsAppShareUrl(tournament: Tournament, pageUrl: string): string {
  const text = [
    `*${tournament.title}* (${tournament.sport})`,
    `📍 ${tournament.venue}, ${tournament.district}`,
    `📅 Starts: ${formatDisplayDate(tournament.start_date)} | Last Reg: ${formatDisplayDate(tournament.last_register_date)}`,
    `💰 Entry: ${tournament.entry_fee} | 🏆 Prize: ${tournament.prize}`,
    `View full details on Arena: ${pageUrl}`,
  ].join("\n");
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
