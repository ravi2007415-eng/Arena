import { randomUUID } from "node:crypto";
import { audience, fail, list, member, ok, spam, text as field, visiblePost } from "@/lib/community";
import { readPostInput } from "@/lib/post-input";
import { sendPush } from "@/lib/push";
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { normalizeSettings } from "@/lib/settings";

function toMessage(doc: Record<string, unknown>) {
  return {
    id: String(doc.id ?? doc._id ?? ""),
    conversationId: String(doc.conversationId ?? ""),
    senderId: String(doc.senderId ?? ""),
    senderName: String(doc.senderName ?? "Arena user"),
    senderInitials: String(doc.senderInitials ?? "AR"),
    text: String(doc.text ?? ""),
    mediaUrl: field(doc.mediaUrl, 200),
    postId: field(doc.postId),
    video: doc.video === true,
    read: list(doc.readBy).some(id => id !== doc.senderId),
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
  const access = await audience(db, userId);
  if (participantIds.some(id => access.noContact.includes(id))) return null;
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
      .find({ conversationId: id }, { projection: { media: 0 }, sort: { createdAt: -1, _id: -1 }, limit: 200 })
      .toArray();

    await db.collection(MONGO_COLLECTIONS.messages).updateMany(
      {
        conversationId: id,
        _id: { $in: messages.map((message) => message._id) },
        senderId: { $ne: session.userId },
        readBy: { $ne: session.userId },
      },
      { $addToSet: { readBy: session.userId } }
    );

    return NextResponse.json({ ok: true, data: messages.reverse().map(toMessage),
      typing: conversation.typingBy !== session.userId && conversation.typingUntil > Date.now() });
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

  const input = await readPostInput(request);
  if (input instanceof Response) return input;
  const { body, media } = input;
  const postId = field(body.postId);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if ((!text && !media && !postId) || text.length > 1000 || spam(text)) {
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
    const recentMessages = await db.collection(MONGO_COLLECTIONS.messages).countDocuments({
      conversationId: id,
      senderId: session.userId,
      createdAt: { $gt: new Date(Date.now() - 60000).toISOString() },
    });
    if (recentMessages >= 40) return fail("You are sending messages too quickly.", 429);

    // Enforce each recipient's current message privacy setting on every send,
    // not only when the conversation is first created.
    const participantIds = Array.isArray(conversation.participantIds)
      ? conversation.participantIds.map(String)
      : [];
    for (const recipientId of participantIds.filter((pid) => pid !== session.userId)) {
      const recipientFilter = ObjectId.isValid(recipientId)
        ? { $or: [{ id: recipientId }, { _id: new ObjectId(recipientId) }] }
        : { id: recipientId };
      const recipient = await db
        .collection(MONGO_COLLECTIONS.profiles)
        .findOne(recipientFilter, { projection: { id: 1, settings: 1 } });
      if (!recipient) return fail("Recipient unavailable.", 404);
      if (postId && (!await visiblePost(db, postId, session.userId) || !await visiblePost(db, postId, recipientId)))
        return fail("Post unavailable.", 403);
      const recipientSettings = normalizeSettings(recipient.settings);
      if (recipientSettings.allowMessages === "nobody") {
        return NextResponse.json(
          { ok: false, error: "This person is not accepting messages." },
          { status: 403 }
        );
      }
      if (recipientSettings.allowMessages === "followers") {
        const follows = await db.collection(MONGO_COLLECTIONS.follows).findOne({
          followerId: session.userId,
          targetId: String(recipient.id ?? recipient._id),
        });
        if (!follows) {
          return NextResponse.json(
            { ok: false, error: "This person only accepts messages from their followers." },
            { status: 403 }
          );
        }
      }
    }

    const initials = session.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
    const now = new Date().toISOString();
    const messageId = randomUUID();
    const message = {
      id: messageId,
      recipientId: participantIds.find(p => p !== session.userId),
      ...(media ? { media, video: media.mime.startsWith("video/"), mediaUrl: `/api/files/message/${messageId}` } : {}),
      ...(postId ? { postId } : {}),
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
      { $set: { lastMessage: text.slice(0, 120) || (media ? "📎" : "↗"), lastMessageAt: now, typingUntil: 0 } }
    );
    for (const uid of participantIds.filter(p => p !== session.userId)) await sendPush(db, uid, "messages");
    return NextResponse.json({ ok: true, data: toMessage(message) }, { status: 201 });
  } catch {
    return storageUnavailableResponse("The message was not sent.");
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return member(request, async (db, user) => {
    const { id } = await context.params;
    if (!await conversationFor(db, id, user.userId)) return fail("Conversation unavailable.", 404);
    await db.collection("conversations").updateOne({ id }, { $set: { typingBy: user.userId, typingUntil: Date.now()+4000 } });
    return ok();
  });
}
