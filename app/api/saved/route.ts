import { NextResponse } from "next/server";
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

export async function GET(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to view saved notices." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Saved notices are temporarily unavailable.");

  try {
    const docs = await db
      .collection(MONGO_COLLECTIONS.savedItems)
      .find({ userId: session.userId })
      .toArray();
    return NextResponse.json({
      ok: true,
      items: docs.map((doc) => String(doc.itemId)),
      source: "mongodb",
    });
  } catch {
    return storageUnavailableResponse("Saved notices are temporarily unavailable.");
  }
}

export async function POST(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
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
  if (!body?.itemId || !["save", "unsave", undefined].includes(body.action)) {
    return NextResponse.json({ ok: false, error: "A valid itemId and action are required." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The saved notice was not changed.");

  try {
    const collection = db.collection(MONGO_COLLECTIONS.savedItems);
    if (body.action === "unsave") {
      await collection.deleteOne({ userId: session.userId, itemId: body.itemId });
    } else {
      await collection.updateOne(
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
  } catch {
    return storageUnavailableResponse("The saved notice was not changed.");
  }
}
