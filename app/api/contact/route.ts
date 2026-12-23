import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { storageUnavailableResponse } from "@/lib/api-errors";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    contact?: string;
    topic?: string;
    message?: string;
  } | null;

  const name = (body?.name ?? "").trim();
  const contact = (body?.contact ?? "").trim();
  const topic = (body?.topic ?? "General").trim();
  const message = (body?.message ?? "").trim();

  if (name.length < 2 || contact.length < 5 || message.length < 10) {
    return NextResponse.json(
      { ok: false, error: "Please provide valid name, contact, and message." },
      { status: 400 }
    );
  }

  const referenceId = `MSG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const doc = {
    id: referenceId,
    name,
    contact,
    topic,
    message,
    createdAt: new Date().toISOString(),
  };

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Your message was not saved. Please try again later.");
  try {
    await db.collection(MONGO_COLLECTIONS.contactMessages).insertOne(doc);
  } catch {
    return storageUnavailableResponse("Your message was not saved. Please try again later.");
  }

  return NextResponse.json({ ok: true, referenceId }, { status: 201 });
}
