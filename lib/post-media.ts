export const MEDIA_LIMIT = 4 * 1024 * 1024;
export const MAX_PHOTOS = 6;
export const ALT_LIMIT = 300;
export const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];

export function attachmentIndex(params: URLSearchParams) {
  const values = params.getAll("index");
  if (!values.length) return 0;
  if (values.length !== 1 || !/^(0|[1-9]\d*)$/.test(values[0])) return null;
  const index = Number(values[0]);
  return index < MAX_PHOTOS ? index : null;
}

export function detectMediaType(data: Uint8Array) {
  if (data.length < 16) return null;
  const tag = (offset: number, length: number) =>
    String.fromCharCode(...data.subarray(offset, offset + length));
  if (tag(0, 3) === "\xff\xd8\xff") return "image/jpeg";
  if (tag(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (tag(0, 4) === "RIFF" && tag(8, 4) === "WEBP") return "image/webp";
  if (tag(0, 4) === "\x1a\x45\xdf\xa3" && tag(4, 128).includes("webm")) return "video/webm";
  if (tag(4, 4) === "ftyp" && /^(isom|iso[2-9]|mp4[12]|avc1|M4V |dash)$/.test(tag(8, 4))) return "video/mp4";
  return null;
}

// HTTP byte ranges allow seeking and iOS playback. Only serve one range per request.
export function mediaRange(value: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start <= end ? { start, end } : null;
}
