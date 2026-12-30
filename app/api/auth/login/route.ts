import { NextResponse } from "next/server";
import {
  createSessionToken,
  isSessionSecretConfigured,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/auth-session";
import type { UserRole } from "@/lib/arena-types";
import { normalizeEmail, normalizePhone, PROFILE_EMAIL_COLLATION } from "@/lib/auth-identifiers";
import { areProfileIdentifierIndexesReady, getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

function unavailable() {
  return NextResponse.json(
    { ok: false, error: "Account storage is temporarily unavailable. Please try again." },
    { status: 503 }
  );
}

function safeRole(value: unknown): UserRole {
  const roles: UserRole[] = ["viewer", "player", "organizer", "team_manager", "referee", "admin", "super_admin"];
  return roles.includes(value as UserRole) ? value as UserRole : "viewer";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password || email.length > 254 || password.length > 256) {
    return NextResponse.json(
      { ok: false, error: "Email and password are required." },
      { status: 400 }
    );
  }
  if (!isSessionSecretConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Authentication is not configured. Please try again later." },
      { status: 503 }
    );
  }

  const db = await getMongoDb();
  if (!db) return unavailable();
  if (!(await areProfileIdentifierIndexesReady(db))) {
    return NextResponse.json(
      { ok: false, error: "Account storage is not ready. Please try again later." },
      { status: 503 }
    );
  }

  try {
    const profiles = db.collection(MONGO_COLLECTIONS.profiles);
    const phone = /^\+?[\d ()-]+$/.test(email) ? normalizePhone(email) : null;
    const username = email.replace(/^@/, "");
    // An explicit @ also disambiguates numeric handles from phone numbers.
    const profile = phone ? await profiles.findOne({ phone })
      : /^[a-z0-9_]{3,24}$/.test(username) ? await profiles.findOne({ username })
      : await profiles.findOne({ email }, { collation: PROFILE_EMAIL_COLLATION });
    if (
      !profile ||
      profile.suspended === true || profile.deleting === true ||
      typeof profile.passwordHash !== "string" ||
      !verifyPassword(password, profile.passwordHash)
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid sign-in details." },
        { status: 401 }
      );
    }

    const userId = String(profile.id ?? profile._id ?? "");
    if (!userId) return NextResponse.json({ ok: false, error: "Invalid email or password." }, { status: 401 });

    const role = safeRole(profile.role);
    const displayName = String(profile.displayName ?? email);
    const token = createSessionToken({ userId });
    const response = NextResponse.json({
      ok: true,
      user: { userId, email: String(profile.email ?? email), role, displayName },
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return response;
  } catch {
    return unavailable();
  }
}
