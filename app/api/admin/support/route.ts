import { requireAdmin } from "@/lib/admin-auth";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { fail } from "@/lib/community";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

// Include older support messages that predate the status field. Oldest first
// ensures every request eventually surfaces even when the queue exceeds 50.
const pending = { status: { $ne: "resolved" } };

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse();
  try {
    const queue = (name: string, fields: Record<string, number>) =>
      db.collection(name).find(pending, {
        projection: { _id: 0, id: 1, createdAt: 1, ...fields },
        sort: { createdAt: 1, _id: 1 }, limit: 50,
      }).toArray();
    const [contacts, deletions] = await Promise.all([
      queue(MONGO_COLLECTIONS.contactMessages, { name: 1, contact: 1, topic: 1, message: 1 }),
      queue(MONGO_COLLECTIONS.deletionRequests, { identifier: 1, reason: 1 }),
    ]);
    return Response.json({ ok: true, contacts, deletions }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return storageUnavailableResponse(); }
}

// Closing an unverified support ticket never changes the account it names.
export async function PATCH(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string" || !body.id || body.id.length > 100 ||
      !["contact", "deletion"].includes(body.kind)) return fail("Invalid ticket.");
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse();
  try {
    const name = body.kind === "contact" ? MONGO_COLLECTIONS.contactMessages : MONGO_COLLECTIONS.deletionRequests;
    const result = await db.collection(name).updateOne({ id: body.id, ...pending },
      { $set: { status: "resolved", resolvedAt: new Date().toISOString() } });
    if (!result.matchedCount && !await db.collection(name).findOne({ id: body.id }, { projection: { id: 1 } })) {
      return fail("Ticket not found.", 404);
    }
    return Response.json({ ok: true, status: "resolved" });
  } catch { return storageUnavailableResponse(); }
}
