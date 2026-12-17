import { NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth-session";
import type { UserRole } from "@/lib/arena-types";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { getArenaStore } from "@/lib/server-arena-store";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  const email = (body?.email ?? "").trim().toLowerCase();
  const password = body?.password ?? "";

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "Email and password are required." },
      { status: 400 }
    );
  }

  const db = await getMongoDb();
  let found: {
    id: string;
    email: string;
    displayName: string;
    role: UserRole;
    passwordHash: string;
  } | null = null;

  if (db) {
    const doc = await db.collection(MONGO_COLLECTIONS.profiles).findOne({ email });
    if (doc && typeof doc.passwordHash === "string") {
      found = {
        id: String(doc.id ?? doc._id),
        email: String(doc.email),
        displayName: String(doc.displayName ?? email),
        role: (doc.role as UserRole) ?? "player",
        passwordHash: doc.passwordHash,
      };
    }
  } else {
    const u = getArenaStore().serverUsers.find((item) => item.email === email);
    if (u) found = u;
  }

  if (!found || !verifyPassword(password, found.passwordHash)) {
    return NextResponse.json(
      { ok: false, error: "Invalid email or password." },
      { status: 401 }
    );
  }

  const token = createSessionToken({
    userId: found.id,
    email: found.email,
    role: found.role,
    displayName: found.displayName,
  });

  const response = NextResponse.json({
    ok: true,
    user: {
      userId: found.id,
      email: found.email,
      role: found.role,
      displayName: found.displayName,
    },
  });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
