import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("This notice is temporarily unavailable.");

  const filter = ObjectId.isValid(id)
    ? { $or: [{ id }, { _id: new ObjectId(id) }] }
    : { id };

  try {
    const doc = await db.collection(MONGO_COLLECTIONS.posts).findOne(filter, { projection: { media: 0 } });
    if (!doc) {
      return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
    }
    const post: Record<string, unknown> = { ...doc, id: String(doc.id ?? doc._id) };

    if (!post.approved || post.isDraft) {
      let session = null;
      try {
        session = await getSessionUser(request);
      } catch {
        session = null;
      }
      const isOwner = session?.userId === String(post.authorId ?? "");
      const isAdmin = session?.role === "admin" || session?.role === "super_admin";
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
      }
    }

    return NextResponse.json({ ok: true, data: post });
  } catch {
    return storageUnavailableResponse("This notice is temporarily unavailable.");
  }
}
