import { Binary } from "mongodb";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getSessionUser } from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { MEDIA_TYPES, mediaRange } from "@/lib/post-media";
import { canAccessAdmin } from "@/lib/rbac";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse();
  const missing = () => new Response(null, { status: 404 });
  try {
    const post = await db.collection(MONGO_COLLECTIONS.posts).findOne({ id }, {
      projection: { media: 1, authorId: 1, approved: 1, isDraft: 1 },
    });
    if (!post || !(post.media?.bytes instanceof Binary) || !MEDIA_TYPES.includes(post.media.mime)) return missing();
    if (post.approved !== true || post.isDraft) {
      const session = await getSessionUser(request);
      if (!session || (session.userId !== post.authorId && !canAccessAdmin(session.role))) return missing();
    }
    const bytes = post.media.bytes.value();
    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Content-Type": post.media.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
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
  } catch {
    return storageUnavailableResponse();
  }
}
