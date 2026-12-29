import { randomUUID } from "node:crypto";
import { readPostInput } from "@/lib/post-input";
import { audience, fail, member, ok, spam, text as field } from "@/lib/community";
import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

const STORY_TTL_MS = 24 * 60 * 60 * 1000;

function toStory(doc: Record<string, unknown>) {
  return {
    id: String(doc.id ?? doc._id ?? ""),
    authorId: String(doc.authorId ?? ""),
    authorName: String(doc.authorName ?? "Arena user"),
    authorInitials: String(doc.authorInitials ?? "AR"),
    text: doc.text ? String(doc.text) : undefined,
    mediaUrl: doc.mediaUrl ? String(doc.mediaUrl) : undefined,
    createdAt: String(doc.createdAt ?? ""),
    expiresAt: String(doc.expiresAt ?? ""),
    video: doc.video === true,
    highlight: doc.highlight === true,
  };
}

export async function GET(request: Request) {
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Stories are temporarily unavailable.");

  try {
    const uid = (await getSessionUser(request))?.userId;
    const access = await audience(db, uid);
    const docs = await db
      .collection(MONGO_COLLECTIONS.stories)
      .find({ authorId: { $nin: access.hidden }, expiresAt: { $gt: new Date().toISOString() } },
        { projection: { media: 0, viewers: 0 }, sort: { createdAt: -1 }, limit: 100 })
      .toArray();
    return NextResponse.json({ ok: true, data: docs.reverse().map(toStory) });
  } catch {
    return storageUnavailableResponse("Stories are temporarily unavailable.");
  }
}

export async function POST(request: Request) {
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
    return NextResponse.json({ ok: false, error: "Sign in to share a story." }, { status: 401 });
  }

  const input = await readPostInput(request);
  if (input instanceof Response) return input;
  const { body, media } = input;
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 300) : "";
  const mediaUrl = typeof body?.mediaUrl === "string" && /^https?:\/\//i.test(body.mediaUrl.trim())
    ? body.mediaUrl.trim()
    : "";
  if ((!text && !mediaUrl && !media) || spam(text)) {
    return NextResponse.json({ ok: false, error: "Add text or an image URL." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The story was not saved.");

  const recent = await db.collection(MONGO_COLLECTIONS.stories).countDocuments({
    authorId: session.userId,
    createdAt: { $gt: new Date(Date.now() - 3600000).toISOString() },
  });
  if (recent >= 20) return fail("Story limit reached. Try again later.", 429);

  const now = new Date();
  const initials = session.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
  const doc: Record<string, unknown> = {
    id: randomUUID(),
    authorId: session.userId,
    authorName: session.displayName,
    authorInitials: initials,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + STORY_TTL_MS).toISOString(),
    viewers: [],
  };
  if (text) doc.text = text;
  if (mediaUrl) doc.mediaUrl = mediaUrl;
  if (media) {
    doc.media = media;
    doc.video = media.mime.startsWith("video/");
    doc.mediaUrl = `/api/files/story/${doc.id}`;
  }

  try {
    await db.collection(MONGO_COLLECTIONS.stories).insertOne(doc);
  } catch {
    return storageUnavailableResponse("The story was not saved.");
  }

  return NextResponse.json({ ok: true, data: toStory(doc) }, { status: 201 });
}

export async function PATCH(request: Request) {
  return member(request, async (db, { userId }) => {
    const body = await request.json().catch(() => null);
    const filter = { id: field(body?.id), authorId: userId };
    const stories = db.collection("stories");
    if (typeof body?.highlight === "boolean") await stories.updateOne(filter, { $set: { highlight: body.highlight } });
    const story = await stories.findOne(filter, { projection: { viewers: 1, highlight: 1 } });
    if (!story) return fail("Story unavailable.", 404);
    const viewers = await db.collection("profiles").find({ id: { $in: story.viewers ?? [], $nin: [userId, ...(await audience(db,userId)).blocked] } },
      { projection: { id: 1, displayName: 1, _id: 0 } }).toArray();
    return ok({ viewers, highlight: !!story.highlight });
  });
}
