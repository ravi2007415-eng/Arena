import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { FeedPost, MatchLevel, SportId } from "@/lib/arena-types";
import { getSessionUser, SessionStorageUnavailableError, type SessionPayload } from "@/lib/auth-session";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { canAccessAdmin, canAccessOrganizer } from "@/lib/rbac";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { readPostInput } from "@/lib/post-input";
import { SPORT_IDS } from "@/lib/sport-themes";
import { DISTRICTS } from "@/lib/districts";

export async function GET(request: Request) {
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Match notices are temporarily unavailable. No data was changed.");

  const url = new URL(request.url);
  const authorId = url.searchParams.get("authorId")?.trim() ?? "";
  const type = url.searchParams.get("type");
  const filter: Record<string, unknown> = { approved: true, isDraft: { $ne: true } };
  filter.type = type === "feed" || type === "reels" ? { $in: ["match", "photo", "reel"] } : "match";
  if (type === "reels") filter.mediaKind = "video";
  if (authorId) {
    filter.authorId = authorId;
    try {
      const session = await getSessionUser(request);
      if (session?.userId === authorId) delete filter.approved;
    } catch {
      // Keep the approved-only filter when the session cannot be read.
    }
  }

  try {
    const documents = await db
      .collection(MONGO_COLLECTIONS.posts)
      .find(filter, { projection: { media: 0 }, sort: { createdAt: -1 }, limit: 100 })
      .toArray();
    const data = documents.map((doc) => ({
      ...doc,
      id: String(doc.id ?? doc._id ?? ""),
    })) as unknown as FeedPost[];
    return NextResponse.json({ ok: true, data });
  } catch {
    return storageUnavailableResponse("Match notices are temporarily unavailable. No data was changed.");
  }
}

export async function POST(request: Request) {
  let session: SessionPayload | null;
  try {
    session = await getSessionUser(request);
  } catch (error) {
    if (error instanceof SessionStorageUnavailableError) {
      return storageUnavailableResponse("Account storage is temporarily unavailable.");
    }
    return storageUnavailableResponse();
  }
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Sign in with an organizer account to publish posts." },
      { status: 401 }
    );
  }
  if (!canAccessOrganizer(session.role) && !canAccessAdmin(session.role)) {
    return NextResponse.json(
      { ok: false, error: "An organizer account is required to publish posts." },
      { status: 403 }
    );
  }

  const input = await readPostInput(request);
  if (input instanceof Response) return input;
  const { body, media } = input;
  const type = body.type ?? "match";
  const mediaKind = media?.mime.startsWith("video/") ? "video" : "image";
  if ((type !== "match" && type !== "photo" && type !== "reel") ||
      (type !== "match" && (!media || type !== (mediaKind === "video" ? "reel" : "photo")))) {
    return NextResponse.json({ ok: false, error: "Attach a photo or video for this post." }, { status: 400 });
  }
  if ((body.sport !== undefined && !SPORT_IDS.includes(body.sport as SportId)) ||
      (body.districtId && !DISTRICTS.some((district) => district.id === body.districtId)) ||
      (body.matchLevel !== undefined && (typeof body.matchLevel !== "string" || !["local", "district", "state"].includes(body.matchLevel)))) {
    return NextResponse.json({ ok: false, error: "Invalid sport, district or level." }, { status: 400 });
  }
  for (const [key, max] of Object.entries({ titleTa: 120, contentEn: 1000, contentTa: 1000, entryFeeEn: 60, entryFeeTa: 60, mediaUrl: 2048 })) {
    const value = body[key];
    if (value !== undefined && (typeof value !== "string" || value.length > max)) {
      return NextResponse.json({ ok: false, error: `Invalid ${key}.` }, { status: 400 });
    }
  }
  if (typeof body.titleEn !== "string" || body.titleEn.trim().length < 5 || body.titleEn.length > 120) {
    return NextResponse.json(
      { ok: false, error: "Post title must be 5–120 characters." },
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
  const id = randomUUID();
  const caption = typeof body.contentEn === "string" && body.contentEn.trim() ? body.contentEn.trim() : title;
  const created: FeedPost = {
    id,
    type,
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
      en: caption,
      ta: typeof body.contentTa === "string" && body.contentTa.trim() ? body.contentTa.trim() : caption,
    },
    mediaKind,
    mediaUrl: media ? `/api/posts/${id}/media` : typeof body.mediaUrl === "string" && /^https?:\/\//i.test(body.mediaUrl.trim())
      ? body.mediaUrl.trim()
      : undefined,
    date: typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : undefined,
    time: typeof body.time === "string" && /^\d{2}:\d{2}$/.test(body.time) ? body.time : undefined,
    entryFee: typeof body.entryFeeEn === "string" && body.entryFeeEn.trim()
      ? {
          en: body.entryFeeEn.trim(),
          ta: typeof body.entryFeeTa === "string" && body.entryFeeTa.trim()
            ? body.entryFeeTa.trim()
            : body.entryFeeEn.trim(),
        }
      : undefined,
    supportCount: 0,
    comments: [],
    createdAt: new Date().toISOString(),
    approved: isAdmin,
    isDraft: false,
  };

  try {
    await db.collection(MONGO_COLLECTIONS.posts).insertOne({
      ...created,
      ...(media ? { media } : {}),
      status: isAdmin ? "approved" : "pending",
    });
  } catch {
    return storageUnavailableResponse("The notice was not saved. Please try again later.");
  }
  return NextResponse.json({ ok: true, data: created }, { status: 201 });
}
