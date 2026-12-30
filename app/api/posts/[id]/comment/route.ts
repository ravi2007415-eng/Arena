import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { PostAuthorRole, PostComment } from "@/lib/arena-types";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { createNotification } from "@/lib/notifications";
import { audience, fail, list, member, ok, spam, text, visiblePost } from "@/lib/community";

function toComment(doc: Record<string, unknown>, uid?: string): PostComment {
  const authorName = (doc.authorName ?? { en: "Arena user", ta: "Arena user" }) as PostComment["authorName"];
  const content = (doc.content ?? { en: "", ta: "" }) as PostComment["content"];
  return {
    id: String(doc.id ?? doc._id ?? ""),
    authorId: String(doc.authorId ?? ""),
    parentId: text(doc.parentId),
    liked: !!uid && list(doc.likedBy).includes(uid),
    likes: list(doc.likedBy).length,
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
    const uid = (await getSessionUser(_request))?.userId;
    const post = await visiblePost(db, postId, uid);
    if (!post) return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
    const docs = await db
      .collection(MONGO_COLLECTIONS.comments)
      .find({ postId, authorId: { $nin: (await audience(db, uid)).blocked } }, { sort: { createdAt: -1, _id: -1 }, limit: 200 })
      .toArray();
    return NextResponse.json({ ok: true, data: docs.reverse().map(doc => toComment(doc, uid)) });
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

  const body = (await request.json().catch(() => null)) as { content?: string; parentId?: string } | null;
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  if (content.length < 1 || content.length > 500 || spam(content)) {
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
    authorId: session.userId,
    parentId: text(body?.parentId),
    id: randomUUID(),
    authorName: { en: session.displayName, ta: session.displayName },
    authorInitials: initials,
    authorRole,
    content: { en: content, ta: content },
    createdAt: new Date().toISOString(),
    replies: [],
  };

  try {
    const post = await visiblePost(db, postId, session.userId, true);
    if (!post) {
      return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
    }

    const comments = db.collection(MONGO_COLLECTIONS.comments);
    const recent = await comments.countDocuments({
      authorId: session.userId,
      createdAt: { $gt: new Date(Date.now() - 60000).toISOString() },
    });
    if (recent >= 15) return fail("You are commenting too quickly. Try again in a minute.", 429);
    if (comment.parentId && !await comments.findOne({ postId, id: comment.parentId, authorId: { $nin: (await audience(db, session.userId)).noContact } })) return fail("Reply unavailable.", 404);
    if (await comments.findOne({ postId, authorId: session.userId, "content.en": content, createdAt: { $gt: new Date(Date.now()-15000).toISOString() } })) return fail("Duplicate comment.", 429);
    await comments.insertOne({
      ...comment,
      postId,
      authorId: session.userId,
    });

    const postTitle = typeof post.title === "object" && post.title !== null
      ? String((post.title as { en?: string }).en ?? "")
      : "";
    await createNotification(db, {
      userId: String(post.authorId ?? ""),
      actorId: session.userId,
      actorName: session.displayName,
      actorInitials: initials,
      type: "comment",
      postId,
      postTitle,
    });
    const handles = Array.from(new Set(
      Array.from(content.matchAll(/(?:^|\s)@([a-zA-Z0-9_]{3,24})/g), match => match[1].toLowerCase()),
    )).slice(0, 5);
    if (handles.length) {
      const people = await db.collection(MONGO_COLLECTIONS.profiles)
        .find({ username: { $in: handles } }, { projection: { id: 1 } }).toArray();
      for (const target of people) {
        const targetId = String(target.id ?? "");
        if (!targetId || targetId === String(post.authorId ?? "") || targetId === session.userId) continue;
        await createNotification(db, {
          userId: targetId, actorId: session.userId, actorName: session.displayName,
          actorInitials: initials, type: "mention", postId, postTitle,
        });
      }
    }
  } catch {
    return storageUnavailableResponse("The comment was not saved.");
  }

  return NextResponse.json({ ok: true, comment }, { status: 201 });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return member(request, async (db, { userId }) => {
    const { id: postId } = await context.params;
    const body = await request.json().catch(() => null);
    const id = text(body?.id);
    const post = await visiblePost(db, postId, userId, true);
    const comments = db.collection("comments");
    const item = await comments.findOne({ id, postId });
    if (!post || !item || (await audience(db, userId)).noContact.includes(item.authorId)) return fail("Unavailable.", 404);
    if (typeof body.liked === "boolean") {
      await db.collection<{ id: string; postId: string; likedBy: string[] }>("comments").updateOne({ id, postId }, body.liked ? { $addToSet: { likedBy: userId } } : { $pull: { likedBy: userId } });
    } else if (body.action === "delete" && [item.authorId, post.authorId].includes(userId)) {
      await comments.deleteOne({ id, postId });
    } else if (body.action === "edit" && item.authorId === userId) {
      const content = text(body.content, 500);
      if (!content || spam(content)) return fail("Invalid comment.");
      await comments.updateOne({ id, postId, authorId: userId }, { $set: { content: { en: content, ta: content } } });
    } else return fail("Not allowed.", 403);
    return ok();
  });
}
