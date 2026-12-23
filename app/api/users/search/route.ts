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
    return NextResponse.json({ ok: false, error: "Sign in to search people." }, { status: 401 });
  }

  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 60);
  if (query.length < 2) {
    return NextResponse.json({ ok: true, data: [] });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("People search is temporarily unavailable.");

  try {
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const docs = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .find(
        { id: { $ne: session.userId }, displayName: { $regex: escaped, $options: "i" } },
        { limit: 10, projection: { id: 1, displayName: 1, role: 1 } }
      )
      .toArray();

    return NextResponse.json({
      ok: true,
      data: docs.map((doc) => {
        const displayName = String(doc.displayName ?? "Arena user");
        const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
        return { id: String(doc.id ?? doc._id), displayName, initials, role: String(doc.role ?? "viewer") };
      }),
    });
  } catch {
    return storageUnavailableResponse("People search is temporarily unavailable.");
  }
}
