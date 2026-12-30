import { randomUUID } from "node:crypto";
import { readPostInput } from "@/lib/post-input";
import { audience, fail, member, ok, spam, text as field } from "@/lib/community";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { storyExtras } from "@/lib/story-features";
import { withResults } from "./polls";
import { toStory } from "./serialize";

const STORY_TTL_MS = 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  try {
    const archive = new URL(request.url).searchParams.get("archive") === "1";
    const uid = (await getSessionUser(request))?.userId;
    if (archive && !uid) return fail("Sign in first.", 401);
    const db = await getMongoDb();
    if (!db) return storageUnavailableResponse("Stories are temporarily unavailable.");
    const access = await audience(db, uid);
    const now = new Date().toISOString();
    const docs = await db
      .collection(MONGO_COLLECTIONS.stories)
      .find(archive ? { authorId: uid, expiresAt: { $lte: now } } :
        { authorId: { $nin: access.hidden }, expiresAt: { $gt: now } },
        { projection: { media: 0, viewers: 0 }, sort: { createdAt: -1 }, limit: 100 })
      .toArray();
    const stories = (archive ? docs : docs.reverse()).map(doc => ({
      ...toStory(doc, archive),
      canInteract: !!uid && !archive && doc.authorId !== uid && !access.noContact.includes(doc.authorId),
    }));
    return NextResponse.json({ ok: true, data: await withResults(db, stories, uid) },
      { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return storageUnavailableResponse("Stories are temporarily unavailable.");
  }
}

export async function POST(request: Request) {
  return member(request, async (db, session) => {
    const input = await readPostInput(request);
    if (input instanceof Response) return input;
    const { body, media } = input;
    const text = field(body.text, 300);
    const mediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl.trim() : "";
    if (mediaUrl && !media) {
      const url = URL.parse(mediaUrl);
      if (mediaUrl.length > 2048 || !url || !/^https?:$/.test(url.protocol) || url.username || url.password)
        return fail("Invalid image URL.");
    }
    const extras = storyExtras(body, spam);
    if (!extras || spam(text)) return fail("Invalid story.");
    const until = extras.style?.countdown;
    if (until && (Date.parse(until) <= Date.now() || Date.parse(until) > Date.now() + 365 * STORY_TTL_MS))
      return fail("Choose a future date within one year.");
    const fallback = extras.poll?.question || extras.question || extras.style?.stickers.join(" ") || (until && "⏳");
    if (!text && !mediaUrl && !media && !fallback) return fail("Add content to your story.");
    const recent = await db.collection(MONGO_COLLECTIONS.stories).countDocuments({
      authorId: session.userId,
      createdAt: { $gt: new Date(Date.now() - 3600000).toISOString() },
    });
    if (recent >= 20) return fail("Story limit reached. Try again later.", 429);

    const now = new Date();
    const initials = session.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
    const doc: Record<string, unknown> = {
      ...extras,
      id: randomUUID(),
      authorId: session.userId,
      authorName: session.displayName,
      authorInitials: initials,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + STORY_TTL_MS).toISOString(),
      viewers: [],
      highlight: body.highlight === true,
    };
    // Older profile highlight renderers only display text and media.
    if (text || (!media && !mediaUrl)) doc.text = text || fallback;
    if (mediaUrl) doc.mediaUrl = mediaUrl;
    if (media) {
      doc.media = media;
      doc.video = media.mime.startsWith("video/");
      doc.mediaUrl = `/api/files/story/${doc.id}`;
    }
    await db.collection(MONGO_COLLECTIONS.stories).insertOne(doc);
    return NextResponse.json({ ok: true, data: toStory(doc) }, { status: 201 });
  });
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
