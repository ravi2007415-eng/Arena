import { Binary } from "mongodb";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getSessionUser } from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { MEDIA_TYPES } from "@/lib/post-media";
import { serveMedia } from "@/lib/serve-media";
import { canAccessAdmin } from "@/lib/rbac";
import { audience } from "@/lib/community";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse();
  const missing = () => new Response(null, { status: 404 });
  try {
    const post = await db.collection(MONGO_COLLECTIONS.posts).findOne({ id }, {
      projection: { media: 1, authorId: 1, approved: 1, isDraft: 1, archived: 1 },
    });
    if (!post || !(post.media?.bytes instanceof Binary) || !MEDIA_TYPES.includes(post.media.mime)) return missing();
    const session = await getSessionUser(request);
    if (session?.userId !== post.authorId) {
      if (post.archived || post.isDraft || (!post.approved ? !canAccessAdmin(session?.role) :
        (await audience(db, session?.userId)).hidden.includes(post.authorId))) return missing();
    }
    return serveMedia(request, post.media);
  } catch {
    return storageUnavailableResponse();
  }
}
