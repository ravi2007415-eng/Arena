import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { PostAuthorRole, PostComment } from "@/lib/arena-types";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { createNotification } from "@/lib/notifications";
import { publishedPostFilter } from "@/lib/post-id";

function toComment(doc: Record<string, unknown>): PostComment {
  const authorName = (doc.authorName ?? { en: "Arena user", ta: "Arena user" }) as PostComment["authorName"];
  const content = (doc.content ?? { en: "", ta: "" }) as PostComment["content"];
  return {
    id: String(doc.id ?? doc._id ?? ""),
    authorName,
    authorInitials: String(doc.authorInitials ?? "AR"),
    authorRole: doc.authorRole === "Organizer" ? "Organizer" : "Player",
    content,
    createdAt: String(doc.createdAt ?? ""),
    replies: Array.isArray(doc.replies) ? (doc.replies as PostComment["replies"]) : [],
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: postId } = await params;

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Comments are temporarily unavailable.");

  try {
    const post = await db.collection(MONGO_COLLECTIONS.posts).findOne(publishedPostFilter(postId), {
      projection: { _id: 1 },
    });
    if (!post) return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
    const docs = await db
      .collection(MONGO_COLLECTIONS.comments)
      .find({ postId }, { sort: { createdAt: -1, _id: -1 }, limit: 200 })
      .toArray();
    return NextResponse.json({ ok: true, data: docs.reverse().map(toComment) });
  } catch {
    return storageUnavailableResponse("Comments are temporarily unavailable.");
  }
}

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
    return NextResponse.json({ ok: false, error: "Sign in to comment." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { content?: string } | null;
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  if (content.length < 1 || content.length > 500) {
    return NextResponse.json(
      { ok: false, error: "Comment must be between 1 and 500 characters." },
      { status: 400 }
    );
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The comment was not saved.");

  const authorRole: PostAuthorRole =
    session.role === "organizer" || session.role === "admin" || session.role === "super_admin"
      ? "Organizer"
      : "Player";
  const initials =
    session.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";

  const comment: PostComment = {
    id: randomUUID(),
    authorName: { en: session.displayName, ta: session.displayName },
    authorInitials: initials,
    authorRole,
    content: { en: content, ta: content },
    createdAt: new Date().toISOString(),
    replies: [],
  };

  try {
    const post = await db.collection(MONGO_COLLECTIONS.posts).findOne(publishedPostFilter(postId), {
      projection: { authorId: 1, title: 1 },
    });
    if (!post) {
      return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
    }

    await db.collection(MONGO_COLLECTIONS.comments).insertOne({
      ...comment,
      postId,
      authorId: session.userId,
    });

    await createNotification(db, {
      userId: String(post.authorId ?? ""),
      actorId: session.userId,
      actorName: session.displayName,
      actorInitials: initials,
      type: "comment",
      postId,
      postTitle: typeof post.title === "object" && post.title !== null
        ? String((post.title as { en?: string }).en ?? "")
        : "",
    });
  } catch {
    return storageUnavailableResponse("The comment was not saved.");
  }

  return NextResponse.json({ ok: true, comment }, { status: 201 });
}
