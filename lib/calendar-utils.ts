import type { Fixture, Locale, Venue } from "./arena-types";
import { pickLocalized } from "./i18n";

function toIcsUtcStamp(dateIso: string, time24: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const [hh, mm] = time24.split(":").map(Number);
  const local = new Date(y || 2026, (m || 1) - 1, d || 1, hh || 18, mm || 0, 0);
  return local.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function addTwoHoursIcsStamp(dateIso: string, time24: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const [hh, mm] = time24.split(":").map(Number);
  const local = new Date(y || 2026, (m || 1) - 1, d || 1, (hh || 18) + 2, mm || 0, 0);
  return local.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildIcsContent(
  fixture: Fixture,
  venue: Venue | undefined,
  locale: Locale = "en"
): string {
  const title = pickLocalized(fixture.title, locale);
  const desc = pickLocalized(fixture.description, locale);
  const location = venue
    ? `${pickLocalized(venue.name, locale)}, ${pickLocalized(venue.address, locale)}`
    : fixture.districtId;
  const start = toIcsUtcStamp(fixture.date, fixture.time);
  const end = addTwoHoursIcsStamp(fixture.date, fixture.time);

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Arena Tamil Nadu//Sports Fixtures//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${fixture.id}@arena.tn`,
    `DTSTAMP:${start}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${title.replace(/[\r\n]/g, " ")}`,
    `DESCRIPTION:${desc.replace(/[\r\n]/g, " ")}`,
    `LOCATION:${location.replace(/[\r\n]/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function buildGoogleCalendarUrl(
  fixture: Fixture,
  venue: Venue | undefined,
  locale: Locale = "en"
): string {
  const title = pickLocalized(fixture.title, locale);
  const desc = pickLocalized(fixture.description, locale);
  const location = venue
    ? `${pickLocalized(venue.name, locale)}, ${pickLocalized(venue.address, locale)}`
    : fixture.districtId;
  const start = toIcsUtcStamp(fixture.date, fixture.time);
  const end = addTwoHoursIcsStamp(fixture.date, fixture.time);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${start}/${end}`,
    details: desc,
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildAppleCalendarDataUrl(
  fixture: Fixture,
  venue: Venue | undefined,
  locale: Locale = "en"
): string {
  const ics = buildIcsContent(fixture, venue, locale);
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}
