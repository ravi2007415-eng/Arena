import { randomUUID } from "node:crypto";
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
  };
}

export async function GET() {
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Stories are temporarily unavailable.");

  try {
    const docs = await db
      .collection(MONGO_COLLECTIONS.stories)
      .find({ expiresAt: { $gt: new Date().toISOString() } }, { sort: { createdAt: 1 }, limit: 100 })
      .toArray();
    return NextResponse.json({ ok: true, data: docs.map(toStory) });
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

  const body = (await request.json().catch(() => null)) as {
    text?: string;
    mediaUrl?: string;
  } | null;
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 300) : "";
  const mediaUrl = typeof body?.mediaUrl === "string" && /^https?:\/\//i.test(body.mediaUrl.trim())
    ? body.mediaUrl.trim()
    : "";
  if (!text && !mediaUrl) {
    return NextResponse.json({ ok: false, error: "Add text or an image URL." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The story was not saved.");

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

  try {
    await db.collection(MONGO_COLLECTIONS.stories).insertOne(doc);
  } catch {
    return storageUnavailableResponse("The story was not saved.");
  }

  return NextResponse.json({ ok: true, data: toStory(doc) }, { status: 201 });
}
