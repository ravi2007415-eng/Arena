import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS, isMongoDuplicateKeyError } from "@/lib/mongodb";
import { readPostInput } from "@/lib/post-input";
import { fail, list, member, ok, personFields, spam, text } from "@/lib/community";
import { profileLinks } from "@/lib/player-profile";
import { profilePosts } from "@/lib/profile-posts";
import sharp from "sharp";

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
      .findOne({ id: session.userId, deleting: { $ne: true }, suspended: { $ne: true } },
        { projection: { ...personFields, sports: 1, position: 1, achievements: 1, team: 1,
          experience: 1, available: 1, links: 1, pinnedPostIds: 1, email: 1, phone: 1, role: 1, bio: 1, createdAt: 1 } });
    if (!profile) {
      return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    }

    const [posts, followers, following, registrations, pinnedPosts] = await Promise.all([
      db.collection(MONGO_COLLECTIONS.posts).countDocuments({
        authorId: session.userId,
        isDraft: { $ne: true },
        archived: { $ne: true },
      }),
      db.collection(MONGO_COLLECTIONS.follows).countDocuments({ targetId: session.userId }),
      db.collection(MONGO_COLLECTIONS.follows).countDocuments({ followerId: session.userId }),
      db.collection("entries").countDocuments({ userId: session.userId, status: "accepted" }),
      profilePosts(db, list(profile.pinnedPostIds).slice(0, 3), session.userId),
    ]);

    return NextResponse.json({
      ok: true,
      profile: {
        id: String(profile.id ?? profile._id),
        displayName: String(profile.displayName ?? ""),
        username: profile.username ?? "",
        private: profile.private === true,
        sports: profile.sports ?? "",
        position: profile.position ?? "",
        achievements: profile.achievements ?? "",
        team: profile.team ?? "",
        experience: profile.experience ?? "",
        available: profile.available === true,
        links: profileLinks(profile.links) ?? [],
        registrations,
        pinnedPosts,
        email: String(profile.email ?? ""),
        phone: String(profile.phone ?? ""),
        role: String(profile.role ?? "viewer"),
        verified: profile.verified === true,
        bio: String(profile.bio ?? ""),
        avatarUrl: String(profile.avatarUrl ?? ""),
        createdAt: String(profile.createdAt ?? ""),
      },
      stats: { posts, followers, following },
    }, { headers: { "Cache-Control": "private, no-store" } });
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

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;

  const updates: Record<string, unknown> = {};
  if (body?.username !== undefined) {
    const username = text(body.username).toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(username)) return fail("Username: 3–24 letters, numbers or underscores.");
    updates.username = username;
  }
  if (typeof body?.private === "boolean") updates.private = body.private;
  if (typeof body?.available === "boolean") updates.available = body.available;
  if (body?.links !== undefined) {
    const links = profileLinks(body.links);
    if (!links || links.some(spam)) return fail("Use up to three valid HTTPS links.");
    updates.links = links;
  }
  for (const key of ["sports", "position", "achievements", "team", "experience"]) {
    if (typeof body?.[key] === "string") {
      const max = key === "achievements" ? 300 : 80;
      if (body[key].length > max) return fail("Profile field too long.");
      const value = text(body[key], max);
      if (spam(value)) return fail("That text looks like spam.");
      updates[key] = value;
    }
  }
  if (typeof body?.displayName === "string") {
    const displayName = body.displayName.trim();
    if (displayName.length < 2 || displayName.length > 80 || spam(displayName)) {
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
    if (spam(bio)) return fail("That bio looks like spam.");
    updates.bio = bio;
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: false, error: "Nothing to update." }, { status: 400 });
  }
  updates.updatedAt = new Date().toISOString();

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The profile was not updated.");

  try {
    if (updates.username) await db.collection("profiles").createIndex({ username: 1 }, { unique: true, sparse: true });
    const result = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .updateOne({ id: session.userId }, { $set: updates });
    if (result.matchedCount === 0) {
      return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, profile: updates });
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) return fail("Username taken.", 409);
    return storageUnavailableResponse("The profile was not updated.");
  }
}

export async function POST(request: Request) {
  return member(request, async (db, user) => {
    const input = await readPostInput(request);
    if (input instanceof Response) return input;
    if (!input.media?.mime.startsWith("image/")) return fail("Select a photo.");
    const bytes = await sharp(input.media.bytes).rotate().resize(384, 384).webp().toBuffer();
    const avatarUrl = `/api/files/avatar/${user.userId}?v=${Date.now()}`;
    await db.collection("profiles").updateOne({ id: user.userId }, { $set: { avatarUrl, avatar: { bytes, mime: "image/webp" } } });
    return ok({ avatarUrl });
  });
}
