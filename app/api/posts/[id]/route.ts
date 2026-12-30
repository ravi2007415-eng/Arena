import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { audience, fail, member, ok, spam, text, visiblePost } from "@/lib/community";
import { canAccessAdmin } from "@/lib/rbac";
import { erasePosts } from "@/lib/cleanup";
import { notifyCaptionMentions } from "@/lib/mentions";
import { validPublishTime } from "@/lib/post-schedule";
import { matchStart } from "@/lib/sports";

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
    const scheduled = !!doc.publishAt && Date.parse(doc.publishAt) > Date.now();
    if (!owner && (post.archived || post.isDraft || (!post.approved ? !canAccessAdmin(session?.role) : scheduled || access.hidden.includes(doc.authorId)))) {
      return fail("Post not found.", 404);
    }
    const author = await db.collection("profiles").findOne({ id: doc.authorId }, { projection: { verified: 1, avatarUrl: 1 } });
    post.authorVerified = author?.verified === true;
    post.scheduled = scheduled;
    post.authorAvatar = author?.avatarUrl;
    return NextResponse.json({ ok: true, data: post }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return storageUnavailableResponse("This notice is temporarily unavailable.");
  }
}

type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  return member(request, async (db, user) => {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const filter: Record<string, unknown> = { id, authorId: user.userId };
    const posts = db.collection("posts");
    const post = await posts.findOne(filter, { projection: { media: 0 } });
    if (!post) return fail("Post not found.", 404);
    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    let newStart: number | undefined;
    const cancel = body?.action === "cancelSchedule";
    if (cancel || body?.action === "schedule") {
      if (post.archived || (!post.isDraft && !(Date.parse(post.publishAt) > Date.now())) || (cancel && post.isDraft))
        return fail("Post changed. Refresh and try again.", 409);
      if (post.isDraft) filter.isDraft = true;
      else filter.publishAt = { $eq: post.publishAt, $gt: updates.updatedAt };
      if (cancel) {
        Object.assign(updates, { isDraft: true, approved: false, status: "draft", createdAt: updates.updatedAt });
      } else {
        if (!validPublishTime(body.publishAt, post.date, post.time)) return fail("Invalid publication time.");
        Object.assign(updates, { publishAt: body.publishAt, createdAt: body.publishAt, mentionsDue: true });
        if (post.isDraft) {
          const approved = canAccessAdmin(user.role);
          Object.assign(updates, { isDraft: false, approved, status: approved ? "approved" : "pending" });
        }
      }
    } else if (body?.action === "archive" || body?.action === "restore") {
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
        const date = String(updates.date ?? post.date ?? "");
        const time = String(updates.time ?? post.time ?? "");
        if (Date.parse(post.publishAt) > Date.now() && !validPublishTime(post.publishAt, date, time))
          return fail("Check match and publication times.");
        if (date !== (post.date ?? "") || time !== (post.time ?? "")) {
          newStart = matchStart(date, time);
          if (date && !Number.isFinite(newStart)) return fail("Invalid match time.");
        }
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
    filter.updatedAt = post.updatedAt ?? null;
    const result = await posts.updateOne(body.action === "publish" ? { ...filter, isDraft: true } : filter, {
      $set: updates, ...(cancel && { $unset: { publishAt: "", mentionsDue: "" } }),
    });
    if (!result.matchedCount) return fail("Post changed. Refresh and try again.", 409);
    if (newStart !== undefined) {
      await db.collection("reminders").updateMany({ postId: id, start: { $exists: true } },
        newStart > Date.now() ? { $set: { start: newStart, due: newStart - 3600000, sent: false } }
          : { $unset: { start: "", due: "", sent: "" } });
    }
    if (body.action === "publish" && updates.approved) await notifyCaptionMentions(db, { ...post, ...updates });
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
