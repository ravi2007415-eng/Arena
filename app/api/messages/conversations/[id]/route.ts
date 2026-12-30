import { randomUUID } from "node:crypto";
import type { Document, UpdateFilter } from "mongodb";
import { fail, list, member, ok, spam, text as field, visiblePost } from "@/lib/community";
import { isMessageId, parseThreadAction, toMessage } from "@/lib/message-actions";
import { readPostInput } from "@/lib/post-input";
import { sendPush } from "@/lib/push";
import { contactError, conversationFor, readMessages } from "../../thread";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  return member(request, async (db, { userId }) => {
    const { id } = await context.params;
    const access = await conversationFor(db, id, userId);
    if (!access) return fail("Conversation not found.", 404);
    return ok({
      data: await readMessages(db, id, userId),
      conversation: { id, groupName: access.thread.groupName, participants: access.thread.participants ?? [],
        pinned: list(access.thread.pinnedBy).includes(userId), muted: list(access.thread.mutedBy).includes(userId) },
      typing: access.thread.typingBy !== userId && access.thread.typingUntil > Date.now(),
    });
  });
}

export async function POST(request: Request, context: Context) {
  return member(request, async (db, { userId, displayName }) => {
    const { id } = await context.params;
    const access = await conversationFor(db, id, userId);
    if (!access) return fail("Conversation not found.", 404);
    const { recipients } = access;
    const input = await readPostInput(request, { voice:true });
    if (input instanceof Response) return input;
    const { body, media } = input;
    const postId = field(body.postId);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if ((!text && !media && !postId) || text.length > 1000 || spam(text))
      return fail("Message must be between 1 and 1000 characters.");
    const replyToId = body.replyToId;
    if (replyToId !== undefined && !isMessageId(replyToId)) return fail("Invalid reply.");

    const messages = db.collection("messages");
    const recent = await messages.countDocuments({
      conversationId: id, senderId: userId,
      createdAt: { $gt: new Date(Date.now() - 60000).toISOString() },
    });
    if (recent >= 40) return fail("You are sending messages too quickly.", 429);
    if (postId && !await visiblePost(db, postId, userId)) return fail("Post unavailable.", 403);
    for (const id of recipients) {
      const denied = await contactError(db,userId,id);
      if (denied) return denied;
      if (postId && !await visiblePost(db,postId,id)) return fail("Post unavailable.",403);
    }

    const parent = replyToId ? await messages.findOne(
      { conversationId: id, id: replyToId, unsent: { $ne: true } }, { projection: { media: 0 } }
    ) : null;
    if (replyToId && !parent) return fail("Original message unavailable.", 404);
    const messageId = randomUUID();
    const now = new Date().toISOString();
    const message = {
      id: messageId, conversationId: id, recipientId: access.thread.groupName ? recipients : recipients[0],
      senderId: userId, senderName: displayName,
      senderInitials: displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "AR",
      ...(media ? { media, video: media.mime.startsWith("video/"), voice:media.mime.startsWith("audio/"), mediaUrl: `/api/files/message/${messageId}` } : {}),
      ...(postId ? { postId } : {}),
      ...(replyToId ? { replyToId } : {}),
      text, readBy: [userId], createdAt: now,
    };
    await messages.insertOne(message);
    const updated = await db.collection("conversations").findOneAndUpdate(
      { _id: access.thread._id, participantIds: access.thread.participantIds },
      { $set: { lastMessageId: messageId, lastMessageAt: now, typingUntil: 0 }, $unset: { lastMessage: "" } },
      { returnDocument: "after", projection: { mutedBy: 1 } }
    );
    if (!updated) {
      await messages.deleteOne({ conversationId: id, id: messageId, senderId: userId });
      return fail("Conversation unavailable.", 404);
    }
    await Promise.all(recipients.filter(pid=>!list(updated.mutedBy).includes(pid)).map(pid=>sendPush(db,pid,"messages",id)));
    return Response.json({ ok: true, data: toMessage(message, userId, parent ?? undefined) }, { status: 201 });
  });
}

export async function PATCH(request: Request, context: Context) {
  return member(request, async (db, { userId }) => {
    const { id } = await context.params;
    // Older clients signal typing with a zero-byte PATCH. Next may still supply a body stream.
    const raw = await request.text();
    let payload: unknown = {};
    if (raw.length) {
      try { payload = JSON.parse(raw); }
      catch { return fail("Invalid conversation action."); }
    }
    const action = parseThreadAction(payload);
    if (!action) return fail("Invalid conversation action.");
    const access = await conversationFor(db, id, userId);
    if (!access) return fail("Conversation unavailable.", 404);
    const { thread, recipients } = access;
    const threads = db.collection("conversations");
    const scope = { _id: thread._id, participantIds: thread.participantIds };
    if (action.action === "mute" || action.action === "pin") {
      const update = (action.action === "pin"
        ? action.value ? { $addToSet: { pinnedBy: userId } } : { $pull: { pinnedBy: userId } }
        : action.value ? { $addToSet: { mutedBy: userId } } : { $pull: { mutedBy: userId } }) as unknown as UpdateFilter<Document>;
      const result = await threads.updateOne(scope, update);
      return result.matchedCount ? ok({ [action.action === "pin" ? "pinned" : "muted"]: action.value })
        : fail("Conversation unavailable.", 404);
    }
    if (action.action !== "unsend") {
      for (const pid of recipients) {
        const denied = await contactError(db, userId, pid);
        if (denied) return denied;
      }
    }
    if (action.action === "typing") {
      await threads.updateOne(scope, { $set: { typingBy: userId, typingUntil: Date.now() + 4000 } });
      return ok();
    }
    if (!("messageId" in action)) return fail("Invalid conversation action.");
    if (action.action === "edit" && spam(action.text)) return fail("Invalid message.");
    const messages = db.collection("messages");
    const filter = { conversationId: id, id: action.messageId, unsent: { $ne: true } };
    const message = await messages.findOne(filter, { projection: { senderId: 1, createdAt: 1 } });
    if (!message) return fail("Message unavailable.", 404);
    const mine = message.senderId === userId;
    if (!mine && action.action !== "react") return fail("Only the sender can change this message.", 403);
    // Each participant owns a separate field, so simultaneous reactions cannot
    // overwrite each other. A tombstone preserves ordering and the send limit.
    const slot = thread.groupName ? `groupReactions.${userId}` : mine ? "senderReaction" : "recipientReaction";
    const change = action.action === "react"
      ? action.reaction ? { $set: { [slot]: action.reaction } } : { $unset: { [slot]: "" as const } }
      : action.action === "edit"
        ? { $set: { text: action.text, editedAt: new Date().toISOString() } }
        : { $set: { unsent: true }, $unset: {
          text: "", media: "", mediaUrl: "", video: "", postId: "", replyToId: "", editedAt: "",
          senderReaction: "", recipientReaction: "", groupReactions:"", recipientId: "", readBy: "", voice:"",
        } as const };
    const result = await messages.updateOne({
      ...filter, _id: message._id, senderId: message.senderId,
    }, change);
    if (!result.matchedCount) return fail("Message unavailable.", 404);
    // Migrate a legacy cached preview only if no newer send has replaced it.
    if (action.action !== "react" && !thread.lastMessageId && thread.lastMessageAt === message.createdAt) {
      await threads.updateOne({ ...scope, lastMessageAt: message.createdAt, lastMessageId: { $exists: false } },
        { $unset: { lastMessage: "" }, $set: { lastMessageId: action.messageId } });
    }
    await threads.updateOne(scope, { $inc: { revision: 1 } });
    return ok();
  });
}
