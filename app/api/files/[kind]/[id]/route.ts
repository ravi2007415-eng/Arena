import { getSessionUser } from "@/lib/auth-session";
import { getMongoDb } from "@/lib/mongodb";
import { audience } from "@/lib/community";
import { serveMedia } from "@/lib/serve-media";
import { storageUnavailableResponse } from "@/lib/api-errors";

export async function GET(request: Request, context: { params: Promise<{ kind: string; id: string }> }) {
  try {
    const { kind, id } = await context.params;
    const db = await getMongoDb();
    if (!db) return storageUnavailableResponse();
    const uid = (await getSessionUser(request))?.userId;
    const access = await audience(db, uid);
    if (kind === "avatar" && !access.blocked.includes(id)) {
      const p = await db.collection("profiles").findOne({ id }, { projection: { avatar: 1 } });
      return serveMedia(request, p?.avatar);
    }
    if (kind === "story") {
      const story = await db.collection("stories").findOne({ id, authorId: { $nin: access.hidden },
        $or: [{ highlight: true }, { expiresAt: { $gt: new Date().toISOString() } }] });
      return serveMedia(request, story?.media);
    }
    if (kind === "message" && uid) {
      const message = await db.collection("messages").findOne({ id });
      if (message && await db.collection("conversations").findOne({ id: message.conversationId,
        participantIds: { $all: [uid], $nin: access.noContact } })) return serveMedia(request, message.media);
    }
    return new Response(null, { status: 404 });
  } catch { return storageUnavailableResponse(); }
}
