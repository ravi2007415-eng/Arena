import type { Locale, SportId } from "./arena-types";
import { translate } from "./i18n";
import { SPORT_IDS } from "./sport-themes";
import { validateIndianPhone } from "./validation";

export interface FixtureSubmissionInput {
  sport: SportId | string;
  tournamentId: string;
  homeTeamId: string;
  awayTeamId: string;
  titleEn: string;
  titleTa?: string;
  date: string;
  time: string;
  venueId: string;
  districtId: string;
  format: string;
  entryFee: string;
  contactPhone: string;
  registrationLink?: string;
  notes?: string;
}

export function validateFixtureSubmission(
  input: FixtureSubmissionInput,
  locale: Locale = "en"
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!SPORT_IDS.includes(input.sport as SportId)) {
    errors.sport = translate(locale, "validation.selectSport");
  }
  if (!input.titleEn || input.titleEn.trim().length < 5) {
    errors.titleEn = translate(locale, "validation.minTitle");
  }
  if (!input.homeTeamId) {
    errors.homeTeamId = translate(locale, "validation.required");
  }
  if (!input.awayTeamId) {
    errors.awayTeamId = translate(locale, "validation.required");
  }
  if (input.homeTeamId && input.awayTeamId && input.homeTeamId === input.awayTeamId) {
    errors.awayTeamId = translate(locale, "validation.sameTeams");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.date = translate(locale, "validation.selectDate");
  }
  if (!/^\d{2}:\d{2}$/.test(input.time)) {
    errors.time = translate(locale, "validation.matchTimeRequired");
  }
  if (!input.venueId) {
    errors.venueId = translate(locale, "validation.required");
  }
  if (!input.districtId) {
    errors.districtId = translate(locale, "validation.required");
  }
  if (!input.format || !input.format.trim()) {
    errors.format = translate(locale, "validation.required");
  }
  if (!validateIndianPhone(input.contactPhone)) {
    errors.contactPhone = translate(locale, "validation.invalidPhone");
  }
  if (input.registrationLink && input.registrationLink.trim()) {
    try {
      const parsed = new URL(input.registrationLink.trim());
      if (parsed.protocol !== "https:") {
        errors.registrationLink = translate(locale, "validation.invalidHttps");
      }
    } catch {
      errors.registrationLink = translate(locale, "validation.invalidHttps");
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateAuthCredentials(
  input: { email: string; password: string; name?: string },
  mode: "signin" | "signup",
  locale: Locale = "en"
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = translate(locale, "validation.invalidEmail");
  }
  if (!input.password || input.password.length < 6) {
    errors.password = translate(locale, "validation.passwordMin");
  }
  if (mode === "signup" && (!input.name || input.name.trim().length < 2)) {
    errors.name = translate(locale, "validation.required");
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
