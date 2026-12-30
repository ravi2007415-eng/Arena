import type { FeedPost } from "./arena-types";

export interface PlayerCardData {
  sports?: string;
  position?: string;
  team?: string;
  experience?: string;
  achievements?: string;
  available?: boolean;
  registrations?: number;
  links?: string[];
}

// Store canonical URLs. Render the actual host, never a user-supplied label.
export function profileLinks(input: unknown): string[] | null {
  if (!Array.isArray(input) || input.length > 3) return null;
  const links = new Set<string>();
  for (const value of input) {
    if (typeof value !== "string" || value.length > 512) return null;
    const raw = value.trim();
    if (!raw) continue;
    if (!/^https:\/\/[^/]/i.test(raw) || /[\s\\\p{Cc}\p{Cf}]/u.test(raw)) return null;
    try {
      const url = new URL(raw);
      if (url.username || url.password || url.port || url.href.length > 512 ||
          !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]+$/i.test(url.hostname) ||
          /\.(?:localhost|local|internal)$/i.test(url.hostname)) return null;
      links.add(url.href);
    } catch {
      return null;
    }
  }
  return [...links];
}

export function collectionName(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value)) return null;
  const name = value.trim().normalize("NFC");
  return name.length <= 40 ? name : null;
}

export function withPins(posts: FeedPost[], pins: FeedPost[] = []) {
  const ids = new Set(pins.map(p => p.id));
  return [...pins, ...posts.filter(p => !ids.has(p.id))];
}
