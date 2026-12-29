import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { audience, fail } from "@/lib/community";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { normalizeSettings } from "@/lib/settings";

function initialsOf(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
}

function pairKeyFor(a: string, b: string): string {
  return [a, b].sort().join(":");
}

function toConversation(doc: Record<string, unknown>) {
  return {
    id: String(doc.id ?? doc._id ?? ""),
    participantIds: Array.isArray(doc.participantIds) ? doc.participantIds.map(String) : [],
    participants: Array.isArray(doc.participants) ? doc.participants : [],
    lastMessage: String(doc.lastMessage ?? ""),
    lastMessageAt: String(doc.lastMessageAt ?? ""),
  };
}

async function readSession(request: Request) {
  try {
    return { session: await getSessionUser(request), unavailable: false as const };
  } catch (error) {
    if (error instanceof SessionStorageUnavailableError) {
      return { session: null, unavailable: true as const };
    }
    return { session: null, unavailable: true as const };
  }
}

export async function GET(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to view messages." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Messages are temporarily unavailable.");

  try {
    const docs = await db
      .collection(MONGO_COLLECTIONS.conversations)
      .find({ participantIds: { $all: [session.userId], $nin: (await audience(db,session.userId)).noContact } }, { sort: { lastMessageAt: -1 }, limit: 50 })
      .toArray();
    return NextResponse.json({ ok: true, data: docs.map(toConversation) });
  } catch {
    return storageUnavailableResponse("Messages are temporarily unavailable.");
  }
}

export async function POST(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to start a conversation." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { targetId?: string } | null;
  const targetId = typeof body?.targetId === "string" ? body.targetId.trim() : "";
  if (!targetId || targetId === session.userId) {
    return NextResponse.json({ ok: false, error: "Choose another person." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The conversation was not created.");

  try {
    const profiles = db.collection(MONGO_COLLECTIONS.profiles);
    const targetFilter = ObjectId.isValid(targetId)
      ? { $or: [{ id: targetId }, { _id: new ObjectId(targetId) }] }
      : { id: targetId };
    const target = await profiles.findOne(targetFilter, { projection: { id: 1, displayName: 1, settings: 1 } });
    if (!target) {
      return NextResponse.json({ ok: false, error: "Person not found." }, { status: 404 });
    }
    const targetUserId = String(target.id ?? target._id);
    if ((await audience(db,session.userId)).noContact.includes(targetUserId)) return fail("Messages unavailable.", 403);
    const targetName = String(target.displayName ?? "Arena user");

    const conversations = db.collection(MONGO_COLLECTIONS.conversations);
    const pairKey = pairKeyFor(session.userId, targetUserId);
    const existing = await conversations.findOne({ pairKey });
    if (existing) {
      return NextResponse.json({ ok: true, data: toConversation(existing) });
    }

    const targetSettings = normalizeSettings(target.settings);
    if (targetSettings.allowMessages === "nobody") {
      return NextResponse.json({ ok: false, error: "This person is not accepting messages." }, { status: 403 });
    }
    if (targetSettings.allowMessages === "followers") {
      const follows = await db
        .collection(MONGO_COLLECTIONS.follows)
        .findOne({ followerId: session.userId, targetId: targetUserId });
      if (!follows) {
        return NextResponse.json(
          { ok: false, error: "This person only accepts messages from their followers." },
          { status: 403 }
        );
      }
    }

    const now = new Date().toISOString();
    const doc = {
      id: randomUUID(),
      pairKey,
      participantIds: [session.userId, targetUserId],
      participants: [
        { id: session.userId, name: session.displayName, initials: initialsOf(session.displayName) },
        { id: targetUserId, name: targetName, initials: initialsOf(targetName) },
      ],
      lastMessage: "",
      lastMessageAt: now,
      createdAt: now,
    };
    await conversations.createIndex({ pairKey: 1 }, { unique: true, sparse: true });
    const result = await conversations.findOneAndUpdate({ pairKey }, { $setOnInsert: doc }, { upsert: true, returnDocument: "after" });
    if (result && result.id !== doc.id) return NextResponse.json({ ok: true, data: toConversation(result) });
    return NextResponse.json({ ok: true, data: toConversation(doc) }, { status: 201 });
  } catch {
    return storageUnavailableResponse("The conversation was not created.");
  }
}
