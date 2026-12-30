import { matchStart } from "./sports";

export function validPublishTime(value: unknown, date?: string, time?: string, now = Date.now()): value is string {
  if (typeof value !== "string" || value.length !== 24) return false;
  const instant = Date.parse(value);
  return instant > now && instant <= now + 365 * 86400000 &&
    new Date(instant).toISOString() === value && (!date || instant < matchStart(date, time));
}

export function localPublishTime(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}

export function scheduleLabel(ta: boolean) {
  return ta ? "அடுத்த 365 நாட்களுக்குள், போட்டி தொடங்கும் முன் ஒரு நேரத்தைத் தேர்வுசெய்யவும்."
    : "Choose a future time within 365 days, before the match starts.";
}
