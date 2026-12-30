import { NextResponse } from "next/server";
import { audience } from "@/lib/community";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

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

const NOTIFICATION_TYPES = new Set([
  "like", "comment", "follow", "reminder", "mention", "registration", "team", "result", "live",
]);

function toItem(doc: Record<string, unknown>) {
  const type = typeof doc.type === "string" && NOTIFICATION_TYPES.has(doc.type) ? doc.type : "follow";
  return {
    id: String(doc.id ?? doc._id ?? ""),
    actorId: String(doc.actorId ?? ""),
    actorName: String(doc.actorName ?? "Arena user"),
    actorInitials: String(doc.actorInitials ?? "AR"),
    type,
    postId: doc.postId ? String(doc.postId) : null,
    postTitle: doc.postTitle ? String(doc.postTitle) : null,
    read: doc.read === true,
    createdAt: String(doc.createdAt ?? ""),
  };
}

export async function GET(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to view notifications." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Notifications are temporarily unavailable.");

  try {
    const collection = db.collection(MONGO_COLLECTIONS.notifications);
    const filter = { userId: session.userId, actorId: { $nin: (await audience(db,session.userId)).noContact } };
    const [docs, unread] = await Promise.all([
      collection
        .find(filter, { sort: { createdAt: -1 }, limit: 50 })
        .toArray(),
      collection.countDocuments({ ...filter, read: false }),
    ]);
    return NextResponse.json({ ok: true, data: docs.map(toItem), unread });
  } catch {
    return storageUnavailableResponse("Notifications are temporarily unavailable.");
  }
}

export async function PATCH(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to update notifications." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      (body.id !== undefined && (typeof body.id !== "string" || !body.id.trim())) ||
      Object.keys(body).some(key => key !== "id")) {
    return NextResponse.json({ ok: false, error: "Invalid notification." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Notifications were not updated.");

  try {
    const collection = db.collection(MONGO_COLLECTIONS.notifications);
    if (body?.id) {
      await collection.updateOne(
        { id: body.id, userId: session.userId },
        { $set: { read: true } }
      );
    } else {
      await collection.updateMany(
        { userId: session.userId, read: false },
        { $set: { read: true } }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return storageUnavailableResponse("Notifications were not updated.");
  }
}
