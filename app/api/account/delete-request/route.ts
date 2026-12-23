import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { storageUnavailableResponse } from "@/lib/api-errors";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    identifier?: string;
    reason?: string;
    source?: "web" | "in-app";
  } | null;

  const identifier = (body?.identifier ?? "").trim();
  const reason = (body?.reason ?? "No reason provided").trim();
  const source: "web" | "in-app" = body?.source === "in-app" ? "in-app" : "web";

  if (identifier.length < 5) {
    return NextResponse.json(
      { ok: false, error: "Enter a valid email address or phone number." },
      { status: 400 }
    );
  }

  const id = `DEL-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const record = {
    id,
    identifier,
    reason,
    source,
    status: "pending" as const,
    createdAt: new Date().toISOString(),
  };

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Your deletion request was not saved.");
  try {
    await db.collection(MONGO_COLLECTIONS.deletionRequests).insertOne(record);
  } catch {
    return storageUnavailableResponse("Your deletion request was not saved.");
  }

  return NextResponse.json({ ok: true, id, status: "pending" }, { status: 201 });
}
