import { detectMediaType, MEDIA_LIMIT } from "./post-media";

export async function readPostInput(request: Request) {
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
    let media: { bytes: Buffer; mime: string } | undefined;
    if (multipart) {
      const form = await new Response(raw, { headers: { "Content-Type": type } }).formData();
      const file = form.get("file");
      const post = form.get("post");
      if (!(file instanceof File) || typeof post !== "string" || form.getAll("file").length !== 1) return invalid();
      if (file.size > MEDIA_LIMIT || Buffer.byteLength(post) > 32 * 1024) return tooLarge();
      const bytes = Buffer.from(await file.arrayBuffer());
      const mime = detectMediaType(bytes);
      if (!mime || file.type !== mime) return invalid();
      media = { bytes, mime };
      body = JSON.parse(post);
    } else {
      body = JSON.parse(raw.toString());
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return invalid();
    return { body, media };
  } catch {
    return invalid();
  }
}
