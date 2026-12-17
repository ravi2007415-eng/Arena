import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { getArenaStore } from "@/lib/server-arena-store";

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  const db = await getMongoDb();
  if (db) {
    const items = await db
      .collection(MONGO_COLLECTIONS.moderationAudit)
      .find({}, { sort: { createdAt: -1 }, limit: 100 })
      .toArray();
    return NextResponse.json({ ok: true, data: items });
  }

  return NextResponse.json({ ok: true, data: getArenaStore().auditLogs });
}
