import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { FeedPost, MatchLevel, SportId } from "@/lib/arena-types";
import { getSessionUser } from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { canAccessAdmin, canAccessOrganizer } from "@/lib/rbac";
import { getArenaStore } from "@/lib/server-arena-store";

export async function GET() {
  const db = await getMongoDb();
  if (db) {
    const documents = await db
      .collection(MONGO_COLLECTIONS.posts)
      .find({ type: "match", approved: true, isDraft: { $ne: true } }, { sort: { createdAt: -1 }, limit: 100 })
      .toArray();
    const data = documents.map((doc) => ({
      ...doc,
      id: String(doc.id ?? doc._id ?? ""),
    })) as unknown as FeedPost[];
    return NextResponse.json({ ok: true, data });
  }

  const data = getArenaStore().posts
    .filter((post) => post.type === "match" && post.approved && !post.isDraft)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  return NextResponse.json({ ok: true, data });
}

export async function POST(request: Request) {
  const session = await getSessionUser(request);
  if (!session || (!canAccessOrganizer(session.role) && !canAccessAdmin(session.role))) {
    return NextResponse.json(
      { ok: false, error: "Sign in with an organizer account to publish match notices." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.titleEn !== "string" || body.titleEn.trim().length < 5) {
    return NextResponse.json(
      { ok: false, error: "Post title must be at least 5 characters." },
      { status: 400 }
    );
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "The database is unavailable. Your notice was not saved." },
      { status: 503 }
    );
  }

  const isAdmin = canAccessAdmin(session.role);
  const title = body.titleEn.trim();
  const created: FeedPost = {
    id: randomUUID(),
    type: "match",
    authorId: session.userId,
    authorName: { en: session.displayName, ta: session.displayName },
    authorInitials: session.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR",
    authorRole: "Organizer",
    authorVerified: isAdmin,
    sport: String(body.sport ?? "other") as SportId,
    matchLevel: String(body.matchLevel ?? "local") as MatchLevel,
    districtId: String(body.districtId ?? ""),
    title: {
      en: title,
      ta: typeof body.titleTa === "string" && body.titleTa.trim() ? body.titleTa.trim() : title,
    },
    content: {
      en: typeof body.contentEn === "string" ? body.contentEn : title,
      ta: typeof body.contentTa === "string" ? body.contentTa : title,
    },
    mediaUrl: typeof body.mediaUrl === "string" ? body.mediaUrl : undefined,
    supportCount: 0,
    comments: [],
    createdAt: new Date().toISOString(),
    approved: isAdmin,
    isDraft: false,
  };

  await db.collection(MONGO_COLLECTIONS.posts).insertOne({
    ...created,
    status: isAdmin ? "approved" : "pending",
  });
  return NextResponse.json({ ok: true, data: created }, { status: 201 });
}
