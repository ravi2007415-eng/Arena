import { storageUnavailableResponse } from "@/lib/api-errors";
import { getSessionUser } from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { attachmentIndex } from "@/lib/post-media";
import { serveMedia } from "@/lib/serve-media";
import { canAccessAdmin } from "@/lib/rbac";
import { audience } from "@/lib/community";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const index = attachmentIndex(new URL(request.url).searchParams);
  if (index === null) return missing();
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse();
  try {
    const post = await db.collection(MONGO_COLLECTIONS.posts).findOne({ id }, {
      projection: { authorId: 1, approved: 1, isDraft: 1, archived: 1, publishAt: 1,
        ...(index ? { "media.attachments": { $slice: [index - 1, 1] } } : { "media.bytes": 1, "media.mime": 1 }) },
    });
    if (!post || !post.authorId) return missing();
    const session = await getSessionUser(request);
    if (session?.userId !== post.authorId) {
      const scheduled = post.publishAt && Date.parse(post.publishAt) > Date.now();
      if (post.archived || post.isDraft ||
          (post.approved !== true ? !canAccessAdmin(session?.role) :
        scheduled || (await audience(db, session?.userId)).hidden.includes(post.authorId))) return missing();
    }
    return serveMedia(request, index ? post.media?.attachments?.[0] : post.media);
  } catch {
    return storageUnavailableResponse();
  }
}
