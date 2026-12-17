import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSessionToken,
  hashPassword,
  SESSION_COOKIE_NAME,
} from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { getArenaStore } from "@/lib/server-arena-store";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    displayName?: string;
    phone?: string;
    accountType?: string;
  } | null;

  const email = (body?.email ?? "").trim().toLowerCase();
  const password = body?.password ?? "";
  const displayName = (body?.displayName ?? "").trim() || email.split("@")[0];
  const phone = (body?.phone ?? "").trim();

  if (!email.includes("@") || password.length < 6) {
    return NextResponse.json(
      { ok: false, error: "Valid email and password (min 6 characters) required." },
      { status: 400 }
    );
  }

  // Never allow client self-assignment of admin/super_admin roles
  const role = body?.accountType === "organizer" ? "organizer" : "player";
  const userId = crypto.randomUUID();
  const passwordHash = hashPassword(password);
  const createdAt = new Date().toISOString();

  const db = await getMongoDb();
  if (db) {
    const existing = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .findOne({ email });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "An account with that email already exists." },
        { status: 409 }
      );
    }
    await db.collection(MONGO_COLLECTIONS.profiles).insertOne({
      id: userId,
      email,
      displayName,
      phone,
      role,
      passwordHash,
      createdAt,
    });
  } else {
    const store = getArenaStore();
    if (store.serverUsers.some((u) => u.email === email)) {
      return NextResponse.json(
        { ok: false, error: "An account with that email already exists." },
        { status: 409 }
      );
    }
    store.serverUsers.push({
      id: userId,
      email,
      displayName,
      phone,
      role,
      passwordHash,
      createdAt,
    });
  }

  const token = createSessionToken({ userId, email, role, displayName });
  const response = NextResponse.json(
    { ok: true, user: { userId, email, role, displayName } },
    { status: 201 }
  );
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
