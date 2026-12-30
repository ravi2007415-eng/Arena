import { ALT_LIMIT, detectMediaType, MAX_PHOTOS, MEDIA_LIMIT } from "./post-media";
import { parseCaptions } from "./captions";
import sharp from "sharp";

type Attachment = { bytes: Buffer; mime: string };

async function readAttachment(file: File, photosOnly: boolean, voice: boolean): Promise<Attachment | null> {
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = detectMediaType(bytes);
  const audio = voice && mime?.startsWith("video/") && file.type === mime.replace("video/", "audio/");
  if (!mime || (!audio && file.type !== mime)) return null;
  if (mime.startsWith("image/")) {
    const image = sharp(bytes, { limitInputPixels: 25000000, failOn: "warning" });
    if (((await image.metadata()).pages ?? 1) !== 1) return null;
    await image.resize(32, 32).raw().toBuffer();
  } else {
    if (photosOnly) return null;
    const { Input, MP4, WEBM, BufferSource, EncodedPacketSink } = await import("mediabunny");
    const input = new Input({ formats: [mime === "video/mp4" ? MP4 : WEBM], source: new BufferSource(bytes) });
    try {
      const track = await input.getPrimaryVideoTrack();
      if (audio) {
        const sound = await input.getPrimaryAudioTrack();
        if (track || !sound || !await sound.getCodec() || !await new EncodedPacketSink(sound).getFirstPacket()) return null;
        const seconds = await input.computeDuration();
        return seconds > 0 && seconds <= 65 ? { bytes, mime: file.type } : null;
      }
      if (!track || !(await track.getCodec()) || !(await new EncodedPacketSink(track).getFirstPacket())) return null;
      const pixels = await track.getDisplayWidth() * await track.getDisplayHeight();
      if (!(pixels > 0 && pixels <= 16777216)) return null;
    } finally { input.dispose(); }
  }
  return { bytes, mime };
}

// Stories, avatars and messages remain single-file uploads.
export async function readPostInput(request: Request, { gallery = false, voice = false } = {}) {
  const type = request.headers.get("content-type") ?? "";
  const multipart = type.startsWith("multipart/form-data;");
  const limit = (multipart ? MEDIA_LIMIT : 0) + 32 * 1024;
  const tooLarge = () => Response.json({ ok: false, error: "Upload limit: 4 MiB." }, { status: 413 });
  const invalid = () => Response.json({ ok: false, error: "Invalid post or unsupported media." }, { status: 400 });
  if (Number(request.headers.get("content-length")) > limit) return tooLarge();
  const reader = request.body?.getReader();
  if (!reader) return invalid();
  try {
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > limit) {
        await reader.cancel();
        return tooLarge();
      }
      chunks.push(chunk.value);
    }
    const raw = Buffer.concat(chunks);
    let body: Record<string, unknown>;
    let media: (Attachment & { attachments?: Attachment[] }) | undefined;
    const alts: string[] = [];
    if (multipart) {
      const form = await new Response(raw, { headers: { "Content-Type": type } }).formData();
      const files = form.getAll("file");
      const post = form.get("post");
      if (typeof post !== "string" || form.getAll("post").length !== 1 || !files.length ||
          files.length > (gallery ? MAX_PHOTOS : 1) || !files.every(file => file instanceof File)) return invalid();
      if (files.reduce((sum, file) => sum + file.size, 0) > MEDIA_LIMIT || Buffer.byteLength(post) > 32 * 1024) return tooLarge();
      body = JSON.parse(post);
      if (gallery && body?.alts !== undefined) {
        if (!Array.isArray(body.alts) || body.alts.length !== files.length) return invalid();
        for (const alt of body.alts) {
          if (typeof alt !== "string" || alt.length > ALT_LIMIT) return invalid();
          alts.push(alt.trim());
        }
      }
      // Decode sequentially to bound peak memory. All bytes live under the
      // existing excluded `media` field, including subsequent slides.
      const items: Attachment[] = [];
      for (const file of files) {
        const item = await readAttachment(file, files.length > 1, voice);
        if (!item) return invalid();
        items.push(item);
      }
      media = items.length === 1 ? items[0] : { ...items[0], attachments: items.slice(1) };
    } else {
      body = JSON.parse(raw.toString());
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return invalid();
    if (gallery && body.alt !== undefined) {
      if (typeof body.alt !== "string" || body.alt.length > ALT_LIMIT) return invalid();
      if (!alts.length) alts.push(body.alt.trim());
    }
    if (gallery && body.subtitles !== undefined &&
        (!media?.mime.startsWith("video/") || typeof body.subtitles !== "string" ||
         body.subtitles.length > 4000 || !parseCaptions(body.subtitles))) return invalid();
    if (gallery && body.coverTime !== undefined &&
        (!media?.mime.startsWith("video/") || typeof body.coverTime !== "number" ||
         !Number.isFinite(body.coverTime) || body.coverTime < 0 || body.coverTime > 86400)) return invalid();
    return { body, media, alts };
  } catch {
    return invalid();
  }
}
