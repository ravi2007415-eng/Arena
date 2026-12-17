import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { getArenaStore } from "@/lib/server-arena-store";

export async function POST(request: Request) {
  const session = await getSessionUser(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Sign in required to sync blocks." },
      { status: 401 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    targetType?: "post" | "tournament" | "organizer";
    targetId?: string;
  } | null;

  if (!body?.targetType || !body?.targetId) {
    return NextResponse.json({ ok: false, error: "Invalid block payload." }, { status: 400 });
  }

  const doc = {
    id: crypto.randomUUID(),
    userId: session.userId,
    targetType: body.targetType,
    targetId: body.targetId,
    createdAt: new Date().toISOString(),
  };

  const db = await getMongoDb();
  if (db) {
    await db.collection(MONGO_COLLECTIONS.blocks).insertOne(doc);
  } else {
    getArenaStore().blocks.unshift(doc);
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
