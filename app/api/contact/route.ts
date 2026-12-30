import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getSessionUser } from "@/lib/auth-session";
import { isValidEmail, normalizePhone } from "@/lib/auth-identifiers";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    contact?: string;
    topic?: string;
    message?: string;
  } | null;

  if (!body || typeof body.name !== "string" || typeof body.contact !== "string" ||
      typeof body.message !== "string" || (body.topic !== undefined && typeof body.topic !== "string")) {
    return NextResponse.json({ ok: false, error: "Invalid support request." }, { status: 400 });
  }
  const name = body.name.trim();
  const contact = (body?.contact ?? "").trim();
  const topic = (body?.topic ?? "General").trim();
  const message = (body?.message ?? "").trim();

  if (name.length < 2 || name.length > 100 || contact.length > 254 || topic.length > 100 ||
      !(isValidEmail(contact) || (/^[+\d ()-]+$/.test(contact) && normalizePhone(contact))) ||
      message.length < 10 || message.length > 4000) {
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
    const session = await getSessionUser(request);
    await db.collection(MONGO_COLLECTIONS.contactMessages).insertOne({
      ...doc, status: "pending", ...(session && { userId: session.userId }),
    });
  } catch {
    return storageUnavailableResponse("Your message was not saved. Please try again later.");
  }

  return NextResponse.json({ ok: true, referenceId }, { status: 201 });
}
