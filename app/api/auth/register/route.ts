import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSessionToken,
  hashPassword,
  isSessionSecretConfigured,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth-session";
import { isValidEmail, normalizeEmail, normalizePhone, PROFILE_EMAIL_COLLATION } from "@/lib/auth-identifiers";
import { areProfileIdentifierIndexesReady, getMongoDb, isMongoDuplicateKeyError, MONGO_COLLECTIONS } from "@/lib/mongodb";

const MIN_PASSWORD_LENGTH = 8;

function unavailable() {
  return NextResponse.json(
    { ok: false, error: "Account storage is temporarily unavailable. No account was created." },
    { status: 503 }
  );
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    displayName?: string;
    phone?: string;
    username?: string;
  } | null;

  if (typeof body?.email !== "string" || typeof body.password !== "string" ||
      (body.displayName !== undefined && typeof body.displayName !== "string") ||
      (body.phone !== undefined && typeof body.phone !== "string") || body.password.length > 256 ||
      body.email.length > 254 || (body.displayName?.length ?? 0) > 80) {
    return NextResponse.json({ ok: false, error: "Invalid account details." }, { status: 400 });
  }
  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  const displayName = (body?.displayName ?? "").trim() || email.split("@")[0];
  const rawPhone = (body?.phone ?? "").trim();
  const phone = normalizePhone(rawPhone);
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  if (body.username !== undefined && !/^[a-z0-9_]{3,24}$/.test(username)) {
    return NextResponse.json({ ok: false, error: "Username: 3–24 letters, numbers or underscores." }, { status: 400 });
  }

  if (!isValidEmail(email) || password.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { ok: false, error: `A valid email and password (at least ${MIN_PASSWORD_LENGTH} characters) are required.` },
      { status: 400 }
    );
  }
  if (rawPhone && !phone) {
    return NextResponse.json(
      { ok: false, error: "Enter a valid phone number." },
      { status: 400 }
    );
  }
  if (!isSessionSecretConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Authentication is not configured. No account was created." },
      { status: 503 }
    );
  }

  const db = await getMongoDb();
  if (!db) return unavailable();
  if (!(await areProfileIdentifierIndexesReady(db))) {
    return NextResponse.json(
      { ok: false, error: "Account indexes are not ready. No account was created." },
      { status: 503 }
    );
  }

  const profiles = db.collection(MONGO_COLLECTIONS.profiles);
  try {
    const emailExists = await profiles.findOne({ email }, { collation: PROFILE_EMAIL_COLLATION });
    if (emailExists) {
      return NextResponse.json(
        { ok: false, error: "An account with that email or phone already exists." },
        { status: 409 }
      );
    }
    if (phone && (await profiles.findOne({ phone }))) {
      return NextResponse.json(
        { ok: false, error: "An account with that email or phone already exists." },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    await profiles.createIndex({ username: 1 }, { unique: true, sparse: true });
    // Concurrent signups may both observe an empty collection. Only one insert
    // can claim the bootstrap marker, even across separate server instances.
    const isFirstAccount = (await profiles.countDocuments({}, { limit: 1 })) === 0;
    if (isFirstAccount) await profiles.createIndex({ bootstrapAdmin: 1 }, { unique: true, sparse: true });
    let role: "admin" | "organizer" = isFirstAccount ? "admin" : "organizer";
    const createdAt = new Date().toISOString();
    const account = {
      id: userId,
      username: username || `player_${userId.slice(0, 12).replace("-", "")}`,
      email,
      displayName,
      phone: phone ?? "",
      verified: false,
      passwordHash: hashPassword(password),
      createdAt,
    };
    try {
      await profiles.insertOne({ ...account, role, ...(isFirstAccount && { bootstrapAdmin: true }) });
    } catch (error) {
      if (!isFirstAccount || !isMongoDuplicateKeyError(error) ||
          !await profiles.findOne({ bootstrapAdmin: true }, { projection: { _id: 1 } })) throw error;
      role = "organizer";
      await profiles.insertOne({ ...account, role });
    }

    const token = createSessionToken({ userId });
    const response = NextResponse.json(
      { ok: true, user: { userId, email, role, displayName, phone: phone ?? "" } },
      { status: 201 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return response;
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      return NextResponse.json(
        { ok: false, error: "That email, phone number or username is already in use." },
        { status: 409 }
      );
    }
    return unavailable();
  }
}
