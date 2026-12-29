import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { createNotification } from "@/lib/notifications";
import { publishedPostFilter } from "@/lib/post-id";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: postId } = await params;

  let session;
  try {
    session = await getSessionUser(request);
  } catch (error) {
    if (error instanceof SessionStorageUnavailableError) {
      return storageUnavailableResponse("Account storage is temporarily unavailable.");
    }
    return storageUnavailableResponse();
  }
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to like notices." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { action?: "like" | "unlike" } | null;
  if (body?.action !== undefined && body.action !== "like" && body.action !== "unlike") {
    return NextResponse.json({ ok: false, error: "Invalid reaction." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The like was not saved.");

  try {
    const posts = db.collection(MONGO_COLLECTIONS.posts);
    const post = await posts.findOne(publishedPostFilter(postId), {
      projection: { supportCount: 1, authorId: 1, title: 1 },
    });
    if (!post) {
      return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
    }

    const likes = db.collection(MONGO_COLLECTIONS.likes);
    const existing = await likes.findOne({ userId: session.userId, postId });
    const shouldLike = body?.action ? body.action === "like" : !existing;

    if (shouldLike && !existing) {
      await likes.updateOne(
        { userId: session.userId, postId },
        {
          $setOnInsert: {
            userId: session.userId,
            postId,
            createdAt: new Date().toISOString(),
          },
        },
        { upsert: true }
      );
      await posts.updateOne({ _id: post._id }, { $inc: { supportCount: 1 } });
      const initials = session.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
      await createNotification(db, {
        userId: String(post.authorId ?? ""),
        actorId: session.userId,
        actorName: session.displayName,
        actorInitials: initials,
        type: "like",
        postId,
        postTitle: typeof post.title === "object" && post.title !== null
          ? String((post.title as { en?: string }).en ?? "")
          : "",
      });
    } else if (!shouldLike && existing) {
      await likes.deleteOne({ userId: session.userId, postId });
      await posts.updateOne({ _id: post._id, supportCount: { $gt: 0 } }, { $inc: { supportCount: -1 } });
    }

    const updated = await posts.findOne({ _id: post._id }, { projection: { supportCount: 1 } });
    const count = Math.max(0, Number(updated?.supportCount ?? 0));
    return NextResponse.json({ ok: true, liked: shouldLike, count });
  } catch {
    return storageUnavailableResponse("The like was not saved.");
  }
}
