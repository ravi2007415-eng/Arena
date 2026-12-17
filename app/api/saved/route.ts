import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { getArenaStore } from "@/lib/server-arena-store";

export async function GET(request: Request) {
  const session = await getSessionUser(request);
  if (!session) {
    return NextResponse.json({ ok: true, items: [], source: "local" });
  }

  const db = await getMongoDb();
  if (db) {
    const docs = await db
      .collection(MONGO_COLLECTIONS.savedItems)
      .find({ userId: session.userId })
      .toArray();
    return NextResponse.json({
      ok: true,
      items: docs.map((d) => String(d.itemId)),
      source: "mongodb",
    });
  }

  return NextResponse.json({
    ok: true,
    items: getArenaStore().savedByUser[session.userId] ?? [],
    source: "memory",
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Sign in to sync saved items across devices." },
      { status: 401 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    itemId?: string;
    action?: "save" | "unsave";
  } | null;

  if (!body?.itemId) {
    return NextResponse.json({ ok: false, error: "itemId required." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (db) {
    if (body.action === "unsave") {
      await db
        .collection(MONGO_COLLECTIONS.savedItems)
        .deleteOne({ userId: session.userId, itemId: body.itemId });
    } else {
      await db.collection(MONGO_COLLECTIONS.savedItems).updateOne(
        { userId: session.userId, itemId: body.itemId },
        {
          $set: {
            userId: session.userId,
            itemId: body.itemId,
            updatedAt: new Date().toISOString(),
          },
        },
        { upsert: true }
      );
    }
    return NextResponse.json({ ok: true });
  }

  const store = getArenaStore();
  const list = store.savedByUser[session.userId] ?? [];
  store.savedByUser[session.userId] =
    body.action === "unsave"
      ? list.filter((id) => id !== body.itemId)
      : list.includes(body.itemId)
      ? list
      : [body.itemId, ...list];

  return NextResponse.json({ ok: true });
}
