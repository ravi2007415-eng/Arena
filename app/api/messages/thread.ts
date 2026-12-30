import { ObjectId, type Db, type Document } from "mongodb";
import { audience, fail, list } from "@/lib/community";
import { isMessageId, messagePreview, toMessage } from "@/lib/message-actions";
import { normalizeSettings } from "@/lib/settings";

export async function conversationFor(db: Db, id: string, userId: string) {
  const { noContact } = await audience(db, userId);
  const thread = await db.collection("conversations").findOne({
    id, participantIds: { $all: [userId], $nin: noContact },
  });
  const recipients = list(thread?.participantIds).filter(pid => pid !== userId);
  return thread && recipients.length ? { thread, recipientId: recipients[0], recipients } : null;
}

// Check current recipient preferences for every outbound interaction, including
// typing, edits and reactions. Reading, unsending and personal settings are local.
export async function contactError(db: Db, userId: string, recipientId: string) {
  const filter = ObjectId.isValid(recipientId)
    ? { $or: [{ id: recipientId }, { _id: new ObjectId(recipientId) }] }
    : { id: recipientId };
  const recipient = await db.collection("profiles").findOne(filter, { projection: { id: 1, settings: 1 } });
  if (!recipient || String(recipient.id ?? recipient._id) !== recipientId) return fail("Recipient unavailable.", 404);
  const { allowMessages } = normalizeSettings(recipient.settings);
  if (allowMessages === "nobody") return fail("This person is not accepting messages.", 403);
  if (allowMessages === "followers" && !await db.collection("follows").findOne({ followerId: userId, targetId: recipientId }))
    return fail("This person only accepts messages from their followers.", 403);
}

export function inbox(db: Db, userId: string, noContact: string[], summary = false) {
  return db.collection("conversations").aggregate([
    { $match: { participantIds: { $all: [userId], $nin: noContact } } },
    { $set: {
      pinned: { $in: [{ $literal: userId }, { $ifNull: ["$pinnedBy", []] }] },
      muted: { $in: [{ $literal: userId }, { $ifNull: ["$mutedBy", []] }] },
    } },
    { $sort: { pinned: -1, lastMessageAt: -1, _id: -1 } },
    { $limit: 50 },
    ...(summary ? [{ $project: { _id: 0, id: 1, lastMessageAt: 1, lastMessageId: 1, revision: 1, muted: 1, pinned: 1 } }] : []),
  ]).toArray();
}

// New conversations store just a pointer for the preview. Editing, unsending or
// deleting a shared post therefore cannot leave a stale copy in the inbox.
export async function presentThreads(db: Db, docs: Document[], userId: string) {
  const conversationId = { $in: docs.map(doc => doc.id) };
  const latest = docs.map(doc => doc.lastMessageId).filter(isMessageId);
  const [previews, unread] = await Promise.all([
    latest.length ? db.collection("messages").find({ conversationId, id: { $in: latest } },
      { projection: { id: 1, conversationId: 1, text: 1, mediaUrl: 1, postId: 1, unsent: 1 } }).toArray() : [],
    db.collection("messages").distinct("conversationId", { conversationId, recipientId: userId, readBy: { $ne: userId } }),
  ]);
  return docs.map(doc => {
    const last = previews.find(row => row.id === doc.lastMessageId && row.conversationId === doc.id);
    return {
      id: String(doc.id ?? doc._id ?? ""),
      participantIds: list(doc.participantIds),
      participants: Array.isArray(doc.participants) ? doc.participants : [],
      groupName: doc.groupName,
      pinned: list(doc.pinnedBy).includes(userId),
      muted: list(doc.mutedBy).includes(userId),
      unread: unread.includes(doc.id),
      lastMessage: last ? messagePreview(last) : String(doc.lastMessage ?? ""),
      lastUnsent: last?.unsent === true,
      lastMessageAt: String(doc.lastMessageAt ?? ""),
    };
  });
}

export async function readMessages(db: Db, conversationId: string, userId: string, search?: RegExp) {
  const collection = db.collection("messages");
  const rows = await collection.find(
    { conversationId, ...(search ? { text: search, unsent: { $ne: true } } : {}) },
    { projection: { media: 0 }, sort: { createdAt: -1, _id: -1 }, limit: 200 }
  ).toArray();
  const parents = new Map(rows.map(row => [row.id, row]));
  const missing = rows.map(row => row.replyToId).filter(id => isMessageId(id) && !parents.has(id));
  if (missing.length) {
    const quotes = await collection.find({ conversationId, id: { $in: missing }, unsent: { $ne: true } },
      { projection: { id: 1, conversationId: 1, senderName: 1, text: 1, postId: 1, mediaUrl: 1 } }).toArray();
    for (const quote of quotes) parents.set(quote.id, quote);
  }
  if (!search && rows.length) {
    await collection.updateMany({
      conversationId, _id: { $in: rows.map(row => row._id) },
      senderId: { $ne: userId }, readBy: { $ne: userId }, unsent: { $ne: true },
    }, { $addToSet: { readBy: userId } });
  }
  return rows.reverse().map(row => toMessage(row, userId, row.replyToId ? parents.get(row.replyToId) : undefined));
}
