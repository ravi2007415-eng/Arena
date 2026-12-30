import { NextResponse } from "next/server";
import {
  getSessionUser,
  hashPassword,
  SessionStorageUnavailableError,
  verifyPassword,
} from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

const MIN_PASSWORD_LENGTH = 8;

export async function POST(request: Request) {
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
    return NextResponse.json({ ok: false, error: "Sign in to change your password." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  } | null;

  const currentPassword = body?.currentPassword ?? "";
  const newPassword = body?.newPassword ?? "";
  if (typeof currentPassword !== "string" || !currentPassword || currentPassword.length > 256 ||
      typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > 256) {
    return NextResponse.json(
      { ok: false, error: `Current password and a new password (at least ${MIN_PASSWORD_LENGTH} characters) are required.` },
      { status: 400 }
    );
  }
  if (newPassword !== body?.confirmPassword) {
    return NextResponse.json({ ok: false, error: "New passwords do not match." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The password was not changed.");

  try {
    const profiles = db.collection(MONGO_COLLECTIONS.profiles);
    const profile = await profiles.findOne({ id: session.userId }, { projection: { passwordHash: 1 } });
    if (!profile?.passwordHash) {
      return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    }
    if (!verifyPassword(currentPassword, String(profile.passwordHash))) {
      return NextResponse.json({ ok: false, error: "Current password is incorrect." }, { status: 401 });
    }

    const result = await profiles.updateOne(
      { id: session.userId, passwordHash: profile.passwordHash, deleting: { $ne: true } },
      { $set: { passwordHash: hashPassword(newPassword), updatedAt: new Date().toISOString() } }
    );
    if (!result.matchedCount) return NextResponse.json({ ok: false, error: "Account changed. Try again." }, { status: 409 });
    return NextResponse.json({ ok: true });
  } catch {
    return storageUnavailableResponse("The password was not changed.");
  }
}
