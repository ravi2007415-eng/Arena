import { Binary } from "mongodb";
import { MEDIA_TYPES, mediaRange } from "./post-media";

export function serveMedia(request: Request, media?: { bytes: Binary; mime: string }) {
  if (!(media?.bytes instanceof Binary) || ![...MEDIA_TYPES,"audio/webm","audio/mp4"].includes(media.mime)) return new Response(null, { status: 404 });
  const bytes = media.bytes.value();
  const headers = new Headers({
    "Accept-Ranges": "bytes", "Content-Type": media.mime, "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  const range = request.headers.get("range");
  if (range) {
    const part = mediaRange(range, bytes.length);
    if (!part) {
      headers.set("Content-Range", `bytes */${bytes.length}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${part.start}-${part.end}/${bytes.length}`);
    headers.set("Content-Length", String(part.end - part.start + 1));
    return new Response(new Uint8Array(bytes.subarray(part.start, part.end + 1)), { status: 206, headers });
  }
  headers.set("Content-Length", String(bytes.length));
  return new Response(new Uint8Array(bytes), { headers });
}
