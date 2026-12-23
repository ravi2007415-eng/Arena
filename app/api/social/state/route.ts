import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

export async function GET(request: Request) {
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
    return NextResponse.json({ ok: false, error: "Sign in to sync your activity." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Your activity is temporarily unavailable.");

  try {
    const [likes, follows] = await Promise.all([
      db.collection(MONGO_COLLECTIONS.likes).find({ userId: session.userId }).toArray(),
      db.collection(MONGO_COLLECTIONS.follows).find({ followerId: session.userId }).toArray(),
    ]);
    return NextResponse.json({
      ok: true,
      likedPostIds: likes.map((doc) => String(doc.postId)),
      followedIds: follows.map((doc) => String(doc.targetId)),
    });
  } catch {
    return storageUnavailableResponse("Your activity is temporarily unavailable.");
  }
}
