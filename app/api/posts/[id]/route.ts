import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { audience, fail, member, ok, spam, text, visiblePost } from "@/lib/community";
import { canAccessAdmin } from "@/lib/rbac";
import { erasePosts } from "@/lib/cleanup";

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

    const session = await getSessionUser(request);
    const owner = session?.userId === post.authorId;
    const access = await audience(db, session?.userId);
    if (!owner && (post.archived || post.isDraft || (!post.approved ? !canAccessAdmin(session?.role) : access.hidden.includes(doc.authorId)))) {
      return fail("Post not found.", 404);
    }
    const author = await db.collection("profiles").findOne({ id: doc.authorId }, { projection: { verified: 1, avatarUrl: 1 } });
    post.authorVerified = author?.verified === true;
    post.authorAvatar = author?.avatarUrl;
    return NextResponse.json({ ok: true, data: post });
  } catch {
    return storageUnavailableResponse("This notice is temporarily unavailable.");
  }
}

type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  return member(request, async (db, user) => {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const filter = { id, authorId: user.userId };
    const posts = db.collection("posts");
    const post = await posts.findOne(filter, { projection: { media: 0 } });
    if (!post) return fail("Post not found.", 404);
    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (body?.action === "archive" || body?.action === "restore") {
      updates.archived = body.action === "archive";
    } else if (body?.action === "edit" || body?.action === "publish") {
      const title = text(body.titleEn ?? post.title.en, 120);
      const caption = text(body.contentEn ?? post.content.en, 1000);
      if (title.length < 5 || spam(title + " " + caption)) return fail("Check the title and caption.");
      updates.title = { en: title, ta: text(body.titleTa ?? post.title.ta, 120) || title };
      updates.content = { en: caption, ta: text(body.contentTa ?? post.content.ta, 1000) || caption };
      if (post.type === "match") {
        if (body.venue !== undefined) updates.venue = text(body.venue, 160);
        if (body.date !== undefined) updates.date = text(body.date, 10);
        if (body.time !== undefined) updates.time = text(body.time, 5);
      }
      const draft = post.isDraft && body.action !== "publish";
      updates.isDraft = !!draft;
      updates.approved = !draft && canAccessAdmin(user.role);
      updates.status = draft ? "draft" : updates.approved ? "approved" : "pending";
      if (body.action === "publish") {
        updates.archived = false;
        updates.createdAt = updates.updatedAt;
      }
    } else return fail("Unknown post action.");
    await posts.updateOne(filter, { $set: updates });
    return ok({ updates });
  });
}

export async function DELETE(request: Request, context: Context) {
  return member(request, async (db, user) => {
    const { id } = await context.params;
    const result = await db.collection("posts").updateOne({ id, authorId: user.userId }, { $set: { archived: true } });
    if (!result.matchedCount) return fail("Post not found.", 404);
    await erasePosts(db, [id]);
    return ok();
  });
}

export async function POST(request: Request, context: Context) {
  return member(request, async (db, user) => {
    const { id } = await context.params;
    const post = await visiblePost(db, id, user.userId);
    if (post?.mediaKind !== "video") return fail("Video not found.", 404);
    const postId = String(post.id ?? post._id);
    const key = { postId, userId: user.userId };
    const view = await db.collection<{ _id: string } & typeof key>("views").updateOne({ _id: `${postId}:${user.userId}` }, { $setOnInsert: key }, { upsert: true });
    if (view.upsertedCount) await db.collection("posts").updateOne({ _id: post._id }, { $inc: { views: 1 } });
    const updated = await db.collection("posts").findOne({ _id: post._id }, { projection: { views: 1 } });
    return ok({ views: Math.max(0, Number(updated?.views ?? 0)) });
  });
}
