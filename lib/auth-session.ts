import crypto from "node:crypto";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { UserRole } from "./arena-types";
import { getMongoDb, MONGO_COLLECTIONS } from "./mongodb";

export const SESSION_COOKIE_NAME = "arena_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const MIN_SESSION_SECRET_BYTES = 32;

export interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  displayName: string;
  exp: number;
}

interface SignedSessionPayload {
  userId: string;
  exp: number;
}

export class SessionStorageUnavailableError extends Error {
  constructor() {
    super("Session storage is unavailable.");
    this.name = "SessionStorageUnavailableError";
  }
}

export function isSessionSecretConfigured(): boolean {
  const secret = process.env.ARENA_SESSION_SECRET?.trim();
  return Boolean(secret && Buffer.byteLength(secret, "utf8") >= MIN_SESSION_SECRET_BYTES);
}

export function sessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

function getSessionSecret(): string | null {
  if (!isSessionSecretConfigured()) return null;
  return process.env.ARENA_SESSION_SECRET!.trim();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!/^[a-f\d]{32}$/i.test(salt) || !/^[a-f\d]{128}$/i.test(keyHex)) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, "hex");
    return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function sign(dataB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(dataB64)
    .digest("base64url");
}

export function createSessionToken(user: Pick<SessionPayload, "userId">): string {
  const secret = getSessionSecret();
  if (!secret) throw new Error("Session signing is not configured.");

  const payload: SignedSessionPayload = {
    userId: user.userId,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  const dataB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${dataB64}.${sign(dataB64, secret)}`;
}

export function verifySessionToken(token?: string | null): SignedSessionPayload | null {
  const secret = getSessionSecret();
  if (!secret || !token) return null;

  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const dataB64 = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = sign(dataB64, secret);
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (actualBytes.length !== expectedBytes.length || !crypto.timingSafeEqual(actualBytes, expectedBytes)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(dataB64, "base64url").toString("utf8")) as Partial<SignedSessionPayload>;
    if (
      typeof payload.userId !== "string" ||
      !payload.userId ||
      typeof payload.exp !== "number" ||
      payload.exp <= Date.now()
    ) {
      return null;
    }
    return { userId: payload.userId, exp: payload.exp };
  } catch {
    return null;
  }
}

function isUserRole(value: unknown): value is UserRole {
  return ["viewer", "player", "organizer", "team_manager", "referee", "admin", "super_admin"].includes(String(value));
}

export async function getSessionUser(request?: Request): Promise<SessionPayload | null> {
  let raw: string | undefined;
  if (request) {
    const cookieHeader = request.headers.get("cookie") ?? "";
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
    if (match?.[1]) {
      try {
        raw = decodeURIComponent(match[1]);
      } catch {
        return null;
      }
    }
  } else {
    // Reading the session cookie is request-time work: opt out of prerendering
    // before touching unstable values such as Date.now().
    await connection();
    try {
      raw = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    } catch {
      return null;
    }
  }

  const signed = verifySessionToken(raw);
  if (!signed) return null;

  const db = await getMongoDb();
  if (!db) throw new SessionStorageUnavailableError();

  try {
    const profiles = db.collection(MONGO_COLLECTIONS.profiles);
    const options = { projection: { id: 1, email: 1, displayName: 1, role: 1, suspended: 1, deleting: 1 } };
    let profile = await profiles.findOne({ id: signed.userId }, options);
    if (!profile && ObjectId.isValid(signed.userId)) {
      profile = await profiles.findOne({ _id: new ObjectId(signed.userId) }, options);
    }
    if (!profile || profile.suspended === true || profile.deleting || !isUserRole(profile.role)) return null;

    return {
      userId: String(profile.id ?? profile._id),
      email: String(profile.email ?? ""),
      displayName: String(profile.displayName ?? profile.email ?? "Arena user"),
      role: profile.role,
      exp: signed.exp,
    };
  } catch {
    throw new SessionStorageUnavailableError();
  }
}
