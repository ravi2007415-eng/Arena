import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

function toMessage(doc: Record<string, unknown>) {
  return {
    id: String(doc.id ?? doc._id ?? ""),
    conversationId: String(doc.conversationId ?? ""),
    senderId: String(doc.senderId ?? ""),
    senderName: String(doc.senderName ?? "Arena user"),
    senderInitials: String(doc.senderInitials ?? "AR"),
    text: String(doc.text ?? ""),
    createdAt: String(doc.createdAt ?? ""),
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

async function conversationFor(
  db: Awaited<ReturnType<typeof getMongoDb>>,
  conversationId: string,
  userId: string
) {
  if (!db) return null;
  const conversation = await db
    .collection(MONGO_COLLECTIONS.conversations)
    .findOne({ id: conversationId });
  if (!conversation) return null;
  const participantIds = Array.isArray(conversation.participantIds)
    ? conversation.participantIds.map(String)
    : [];
  if (!participantIds.includes(userId)) return null;
  return conversation;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to view messages." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Messages are temporarily unavailable.");

  try {
    const conversation = await conversationFor(db, id, session.userId);
    if (!conversation) {
      return NextResponse.json({ ok: false, error: "Conversation not found." }, { status: 404 });
    }

    const messages = await db
      .collection(MONGO_COLLECTIONS.messages)
      .find({ conversationId: id }, { sort: { createdAt: 1 }, limit: 200 })
      .toArray();

    await db.collection(MONGO_COLLECTIONS.messages).updateMany(
      { conversationId: id, senderId: { $ne: session.userId }, readBy: { $ne: session.userId } },
      { $addToSet: { readBy: session.userId } }
    );

    return NextResponse.json({ ok: true, data: messages.map(toMessage) });
  } catch {
    return storageUnavailableResponse("Messages are temporarily unavailable.");
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to send messages." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { text?: string } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (text.length < 1 || text.length > 1000) {
    return NextResponse.json(
      { ok: false, error: "Message must be between 1 and 1000 characters." },
      { status: 400 }
    );
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The message was not sent.");

  try {
    const conversation = await conversationFor(db, id, session.userId);
    if (!conversation) {
      return NextResponse.json({ ok: false, error: "Conversation not found." }, { status: 404 });
    }

    const initials = session.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
    const now = new Date().toISOString();
    const message = {
      id: randomUUID(),
      conversationId: id,
      senderId: session.userId,
      senderName: session.displayName,
      senderInitials: initials,
      text,
      readBy: [session.userId],
      createdAt: now,
    };

    await db.collection(MONGO_COLLECTIONS.messages).insertOne(message);
    await db.collection(MONGO_COLLECTIONS.conversations).updateOne(
      { id },
      { $set: { lastMessage: text.slice(0, 120), lastMessageAt: now } }
    );

    return NextResponse.json({ ok: true, data: toMessage(message) }, { status: 201 });
  } catch {
    return storageUnavailableResponse("The message was not sent.");
  }
}
