import {
  ALLOWED_POSTER_MIME_TYPES,
  DISTRICT_NAMES,
  MAX_POSTER_SIZE_BYTES,
  SPORTS,
} from "./constants";

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validatePosterFile(file: File | null): string | null {
  if (!file) return "Please upload a tournament poster image.";
  if (!ALLOWED_POSTER_MIME_TYPES.includes(file.type as (typeof ALLOWED_POSTER_MIME_TYPES)[number])) {
    return "Only JPG, PNG, or WebP poster images are allowed.";
  }
  if (file.size > MAX_POSTER_SIZE_BYTES) {
    return "Poster must be 2 MB or smaller.";
  }
  return null;
}

export function validateIndianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()+]/g, "");
  return /^(91)?[6-9]\d{9}$/.test(cleaned);
}

export function validateTournamentInput(data: {
  title: string;
  sport: string;
  category: string;
  district: string;
  venue: string;
  map_link?: string;
  start_date: string;
  last_register_date: string;
  entry_fee: string;
  prize: string;
  team_size: string;
  age_limit: string;
  organizer_name: string;
  phone: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (data.title.trim().length < 5) {
    errors.title = "Title must be at least 5 characters.";
  }
  if (!SPORTS.some((s) => s.id === data.sport)) {
    errors.sport = "Select a valid sport.";
  }
  if (!data.category.trim()) {
    errors.category = "Category is required (e.g., Open, Under-19, Men, Women).";
  }
  if (!DISTRICT_NAMES.includes(data.district)) {
    errors.district = "Select a Tamil Nadu district.";
  }
  if (data.venue.trim().length < 4) {
    errors.venue = "Enter a valid venue / ground name.";
  }
  if (data.map_link && data.map_link.trim() && !data.map_link.startsWith("https://")) {
    errors.map_link = "Map link must start with https://";
  }
  if (!data.start_date) {
    errors.start_date = "Start date is required.";
  }
  if (!data.last_register_date) {
    errors.last_register_date = "Last registration date is required.";
  } else if (data.start_date && data.last_register_date > data.start_date) {
    errors.last_register_date = "Last registration date cannot be after the start date.";
  }
  if (!data.entry_fee.trim()) {
    errors.entry_fee = "Entry fee is required (enter Free if ₹0).";
  }
  if (!data.prize.trim()) {
    errors.prize = "Prize details are required.";
  }
  if (!data.team_size.trim()) {
    errors.team_size = "Team size / event format is required.";
  }
  if (!data.age_limit.trim()) {
    errors.age_limit = "Age limit is required (e.g., Open, U-21).";
  }
  if (data.organizer_name.trim().length < 2) {
    errors.organizer_name = "Organizer or club name is required.";
  }
  if (!validateIndianPhone(data.phone)) {
    errors.phone = "Enter a valid 10-digit Indian mobile number.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
