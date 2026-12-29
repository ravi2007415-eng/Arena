import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { audience, visiblePost } from "@/lib/community";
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
      .find({ userId: session.userId }, { sort: { updatedAt: -1, _id: -1 } })
      .toArray();
    const items = docs.map((doc) => String(doc.itemId));
    if (new URL(request.url).searchParams.get("include") === "posts") {
      const ids = items.slice(0, 100);
      const posts = await db.collection(MONGO_COLLECTIONS.posts).find({
        $or: [{ id: { $in: ids } }, { _id: { $in: ids.filter(id => ObjectId.isValid(id)).map(id => new ObjectId(id)) } }],
        approved: true,
        archived: { $ne: true },
        authorId: { $nin: (await audience(db, session.userId)).hidden },
        isDraft: { $ne: true },
        type: { $in: ["match", "photo", "reel"] },
      }, { projection: { media: 0 } }).toArray();
      const byId = new Map(posts.map(post => [String(post.id ?? post._id), post]));
      const data = ids.flatMap(id => byId.has(id) ? [{ ...byId.get(id), id }] : []);
      return NextResponse.json({ ok: true, items, data, source: "mongodb" });
    }
    return NextResponse.json({
      ok: true,
      items,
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
  if (typeof body?.itemId !== "string" || !body.itemId.trim() || body.itemId.length > 128 || !["save", "unsave", undefined].includes(body.action)) {
    return NextResponse.json({ ok: false, error: "A valid itemId and action are required." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The saved notice was not changed.");

  try {
    const collection = db.collection(MONGO_COLLECTIONS.savedItems);
    if (body.action === "unsave") {
      await collection.deleteOne({ userId: session.userId, itemId: body.itemId });
    } else {
      const post = await visiblePost(db, body.itemId, session.userId);
      if (!post) return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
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
