import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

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
    return NextResponse.json({ ok: false, error: "Sign in to view stories." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The story view was not saved.");

  try {
    await db
      .collection(MONGO_COLLECTIONS.stories)
      .updateOne({ id }, { $addToSet: { viewers: session.userId } });
    return NextResponse.json({ ok: true });
  } catch {
    return storageUnavailableResponse("The story view was not saved.");
  }
}
