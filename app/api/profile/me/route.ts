import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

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
    return NextResponse.json({ ok: false, error: "Sign in to view your profile." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Profile is temporarily unavailable.");

  try {
    const profile = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .findOne({ id: session.userId });
    if (!profile) {
      return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    }

    const [posts, followers, following] = await Promise.all([
      db.collection(MONGO_COLLECTIONS.posts).countDocuments({
        authorId: session.userId,
        isDraft: { $ne: true },
      }),
      db.collection(MONGO_COLLECTIONS.follows).countDocuments({ targetId: session.userId }),
      db.collection(MONGO_COLLECTIONS.follows).countDocuments({ followerId: session.userId }),
    ]);

    return NextResponse.json({
      ok: true,
      profile: {
        id: String(profile.id ?? profile._id),
        displayName: String(profile.displayName ?? ""),
        email: String(profile.email ?? ""),
        phone: String(profile.phone ?? ""),
        role: String(profile.role ?? "viewer"),
        verified: profile.verified === true,
        bio: String(profile.bio ?? ""),
        avatarUrl: String(profile.avatarUrl ?? ""),
        createdAt: String(profile.createdAt ?? ""),
      },
      stats: { posts, followers, following },
    });
  } catch {
    return storageUnavailableResponse("Profile is temporarily unavailable.");
  }
}

export async function PATCH(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to edit your profile." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    displayName?: string;
    bio?: string;
  } | null;

  const updates: Record<string, unknown> = {};
  if (typeof body?.displayName === "string") {
    const displayName = body.displayName.trim();
    if (displayName.length < 2 || displayName.length > 80) {
      return NextResponse.json(
        { ok: false, error: "Display name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }
    updates.displayName = displayName;
  }
  if (typeof body?.bio === "string") {
    const bio = body.bio.trim();
    if (bio.length > 200) {
      return NextResponse.json({ ok: false, error: "Bio must be 200 characters or fewer." }, { status: 400 });
    }
    updates.bio = bio;
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: false, error: "Nothing to update." }, { status: 400 });
  }
  updates.updatedAt = new Date().toISOString();

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The profile was not updated.");

  try {
    const result = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .updateOne({ id: session.userId }, { $set: updates });
    if (result.matchedCount === 0) {
      return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, profile: updates });
  } catch {
    return storageUnavailableResponse("The profile was not updated.");
  }
}
