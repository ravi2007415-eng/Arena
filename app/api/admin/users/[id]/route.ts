import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;
  const { id } = await params;

  if (id === guard.session.userId) {
    return NextResponse.json({ ok: false, error: "You cannot suspend your own account." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as { suspended?: boolean } | null;
  if (typeof body?.suspended !== "boolean") {
    return NextResponse.json({ ok: false, error: "A suspended value is required." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The account was not updated.");

  const filter = ObjectId.isValid(id) ? { $or: [{ id }, { _id: new ObjectId(id) }] } : { id };

  try {
    const result = await db.collection(MONGO_COLLECTIONS.profiles).updateOne(filter, {
      $set: { suspended: body.suspended, updatedAt: new Date().toISOString() },
    });
    if (result.matchedCount === 0) {
      return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, suspended: body.suspended });
  } catch {
    return storageUnavailableResponse("The account was not updated.");
  }
}
