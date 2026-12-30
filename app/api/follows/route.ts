import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { createNotification } from "@/lib/notifications";
import { audience, fail, ok } from "@/lib/community";

export async function POST(request: Request) {
  let session;
  try {
    session = await getSessionUser(request);
  } catch (error) {
    if (error instanceof SessionStorageUnavailableError) {
      return storageUnavailableResponse("Account storage is temporarily unavailable.");
    }
    return storageUnavailableResponse();
  }
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to follow organizers." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    targetId?: string;
    action?: "follow" | "unfollow";
  } | null;
  const targetId = typeof body?.targetId === "string" ? body.targetId.trim() : "";
  if (!targetId || targetId === session.userId ||
      (body?.action !== undefined && body.action !== "follow" && body.action !== "unfollow")) {
    return NextResponse.json({ ok: false, error: "A valid target is required." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The follow was not changed.");

  try {
    const collection = db.collection(MONGO_COLLECTIONS.follows);
    const target = await db.collection("profiles").findOne({ id: targetId }, { projection: { private: 1 } });
    if (!target || (await audience(db, session.userId)).blocked.includes(targetId)) return fail("Profile unavailable.", 404);
    const pair = { followerId: session.userId, targetId };
    const existing = await collection.findOne({ followerId: session.userId, targetId });
    const shouldFollow = body?.action
      ? body.action === "follow"
      : !existing;

    if (shouldFollow) {
      if (target.private && !existing) {
        await db.collection("requests").updateOne(pair, { $setOnInsert: pair }, { upsert: true });
        return ok({ following: false, requested: true });
      }
      const result = await collection.updateOne(
        { followerId: session.userId, targetId },
        {
          $setOnInsert: {
            followerId: session.userId,
            targetId,
            createdAt: new Date().toISOString(),
          },
        },
        { upsert: true }
      );
      await db.collection("requests").deleteMany(pair);
      if (result.upsertedCount > 0) {
        const initials = session.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
        await createNotification(db, {
          userId: targetId,
          actorId: session.userId,
          actorName: session.displayName,
          actorInitials: initials,
          type: "follow",
        });
      }
    } else {
      await db.collection("requests").deleteMany(pair);
      await collection.deleteOne({ followerId: session.userId, targetId });
    }

    return NextResponse.json({ ok: true, following: shouldFollow });
  } catch {
    return storageUnavailableResponse("The follow was not changed.");
  }
}
