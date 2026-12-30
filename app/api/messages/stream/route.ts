import { getSessionUser } from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { audience } from "@/lib/community";

const encoder = new TextEncoder();
const POLL_MS = 700;

function jsonError(error: string, status: number) {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/**
 * Server-Sent Events channel for the messaging screen.
 * Emits lightweight "conversations" / "messages" invalidation events whenever the
 * database state for the signed-in user changes; the client then refreshes through
 * the regular authenticated endpoints so all privacy rules stay in one place.
 *
 * "ready" is only sent once the first poll has captured its baseline, so any
 * change made after the client sees "ready" is guaranteed to emit an event.
 */
export async function GET(request: Request) {
  let session;
  try {
    session = await getSessionUser(request);
  } catch {
    return jsonError("Messages are temporarily unavailable.", 503);
  }
  if (!session) return jsonError("Sign in to view messages.", 401);

  const db = await getMongoDb();
  if (!db) return jsonError("Messages are temporarily unavailable.", 503);

  const userId = session.userId;
  const activeId = new URL(request.url).searchParams.get("conversation") ?? "";
  const conversations = db.collection(MONGO_COLLECTIONS.conversations);
  const messages = db.collection(MONGO_COLLECTIONS.messages);

  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    closed = true;
    if (timer) clearTimeout(timer);
    request.signal.removeEventListener("abort", stop);
  };
  request.signal.addEventListener("abort", stop, { once: true });

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const cleanup = () => {
        if (closed) return;
        stop();
        try {
          controller.close();
        } catch {
          // Already closed by the runtime.
        }
      };
      const write = (chunk: string) => {
        if (closed) return false;
        try {
          controller.enqueue(encoder.encode(chunk));
          return true;
        } catch {
          cleanup();
          return false;
        }
      };
      const send = (event: string, data: unknown) =>
        write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

      let conversationSignature = "";
      let messageSignature = "";
      let ready = false;
      let ticks = 0;

      const tick = async () => {
        if (closed) return;
        try {
          if (ticks > 0 && ticks % 20 === 0 && !(await getSessionUser(request))) {
            send("session-ended", {});
            cleanup();
            return;
          }
          const { noContact } = await audience(db, userId);
          const [docs, unread] = await Promise.all([
            conversations
              .find(
                { participantIds: { $all: [userId], $nin: noContact } },
                {
                  projection: { _id: 0, id: 1, lastMessage: 1, lastMessageAt: 1, typingUntil: 1, typingBy: 1 },
                  sort: { lastMessageAt: -1 },
                  limit: 50,
                }
              )
              .toArray(),
            messages.countDocuments({
              recipientId: userId,
              senderId: { $nin: noContact },
              readBy: { $ne: userId },
            }),
          ]);
          const nextConversation = JSON.stringify({ docs, unread });
          if (nextConversation !== conversationSignature) {
            const first = !conversationSignature;
            conversationSignature = nextConversation;
            if (!first) send("conversations", { at: Date.now() });
          }

          if (activeId) {
            const conversation = await conversations.findOne(
              { id: activeId, participantIds: { $all: [userId], $nin: noContact } },
              { projection: { _id: 0, typingBy: 1, typingUntil: 1 } }
            );
            let nextMessage: string;
            if (!conversation) {
              nextMessage = "gone";
            } else {
              const rows = await messages
                .find(
                  { conversationId: activeId },
                  { projection: { _id: 0, id: 1, readBy: 1, senderId: 1, createdAt: 1 }, sort: { createdAt: -1, _id: -1 }, limit: 200 }
                )
                .toArray();
              const typing = conversation.typingBy !== userId && Number(conversation.typingUntil ?? 0) > Date.now();
              nextMessage = JSON.stringify({
                rows: rows.map((row) => [String(row.id ?? row._id ?? ""), Array.isArray(row.readBy) ? row.readBy.length : 0]),
                typing,
              });
            }
            if (nextMessage !== messageSignature) {
              const first = !messageSignature;
              messageSignature = nextMessage;
              if (!first) send("messages", { at: Date.now() });
            }
          }
          if (!ready) {
            ready = true;
            if (!send("ready", { ok: true })) return;
          }
        } catch {
          // Let EventSource reconnect and the client fall back to polling.
          cleanup();
          return;
        }
        ticks += 1;
        if (ticks % 20 === 0 && !write(": ping\n\n")) return;
        if (!closed) timer = setTimeout(tick, POLL_MS);
      };

      void tick();
    },
    cancel: stop,
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
