import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { normalizeSettings, type UserSettings } from "@/lib/settings";

async function readSession(request: Request) {
  try {
    return { session: await getSessionUser(request), unavailable: false as const };
  } catch (error) {
    if (error instanceof SessionStorageUnavailableError) {
      return { session: null, unavailable: true as const };
    }
    return { session: null, unavailable: true as const };
  }
}

export async function GET(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to view settings." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Settings are temporarily unavailable.");

  try {
    const profile = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .findOne({ id: session.userId }, { projection: { settings: 1, email: 1, displayName: 1 } });
    if (!profile) {
      return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      settings: normalizeSettings(profile.settings),
      account: { email: String(profile.email ?? ""), displayName: String(profile.displayName ?? "") },
    });
  } catch {
    return storageUnavailableResponse("Settings are temporarily unavailable.");
  }
}

export async function PATCH(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to update settings." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Partial<UserSettings> | null;
  if (!body) {
    return NextResponse.json({ ok: false, error: "Nothing to update." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (body.allowMessages !== undefined) {
    if (!["everyone", "followers", "nobody"].includes(body.allowMessages)) {
      return NextResponse.json({ ok: false, error: "Invalid message permission." }, { status: 400 });
    }
    updates["settings.allowMessages"] = body.allowMessages;
  }
  for (const key of ["notifyLikes", "notifyComments", "notifyFollows", "notifyMentions", "notifySports"] as const) {
    if (body[key] !== undefined) {
      if (typeof body[key] !== "boolean") {
        return NextResponse.json({ ok: false, error: "Invalid notification setting." }, { status: 400 });
      }
      updates[`settings.${key}`] = body[key];
    }
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: false, error: "Nothing to update." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Settings were not updated.");

  try {
    const result = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .updateOne({ id: session.userId }, { $set: { ...updates, updatedAt: new Date().toISOString() } });
    if (result.matchedCount === 0) {
      return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    }
    const profile = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .findOne({ id: session.userId }, { projection: { settings: 1 } });
    return NextResponse.json({ ok: true, settings: normalizeSettings(profile?.settings) });
  } catch {
    return storageUnavailableResponse("Settings were not updated.");
  }
}
