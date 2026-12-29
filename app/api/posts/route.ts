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
import { audience, fail, spam, text } from "@/lib/community";
import { ObjectId } from "mongodb";

export async function GET(request: Request) {
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Match notices are temporarily unavailable. No data was changed.");

  const url = new URL(request.url);
  const authorId = url.searchParams.get("authorId")?.trim() ?? "";
  const type = url.searchParams.get("type");
  const filter: Record<string, unknown> = { approved: true, isDraft: { $ne: true }, archived: { $ne: true } };
  filter.type = type === "feed" || type === "reels" ? { $in: ["match", "photo", "reel"] } : "match";
  if (type === "reels") filter.mediaKind = "video";
  if (url.searchParams.get("matches")==="1") filter.type = "match";
  try {
    const session = await getSessionUser(request);
    const access = await audience(db, session?.userId);
    const param = (key: string) => url.searchParams.get(key);
    const limit = Math.max(1, Math.min(100, Number.parseInt(param("limit") ?? "") || (authorId || !type ? 100 : 18)));
    filter.authorId = { $nin: access.hidden };
    if (authorId) {
      if (access.hidden.includes(authorId)) return NextResponse.json({ ok: true, data: [] });
      filter.authorId = authorId;
      if (session?.userId === authorId) {
        delete filter.approved;
        if (param("library") === "1") { delete filter.archived; delete filter.isDraft; }
      }
    } else if (param("following") === "1") filter.authorId = { $in: access.following, $nin: access.hidden };
    for (const field of ["sport", "districtId"]) if (param(field)) filter[field] = param(field);
    const q = text(param("q"), 64);
    if (q) {
      const regex = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
      filter.$or = ["title.en","title.ta","content.en","content.ta","authorName.en","districtId","sport","venue"]
        .map(key => ({ [key]: regex }));
    }
    const cursor = param("cursor");
    if (cursor) {
      const [date, id] = cursor.split("|");
      if (!ObjectId.isValid(id) || !Number.isFinite(Date.parse(date))) return fail("Invalid cursor.");
      filter.$and = [{ $or: [{ createdAt: { $lt: date } }, { createdAt: date, _id: { $lt: new ObjectId(id) } }] }];
    }
    const documents = await db
      .collection(MONGO_COLLECTIONS.posts)
      .find(filter, { projection: { media: 0 }, sort: { createdAt: -1, _id: -1 }, limit: limit + 1 })
      .toArray();
    const extra = documents.length > limit;
    if (extra) documents.pop();
    const end = documents.at(-1);
    const profiles = await db.collection("profiles").find({ id: { $in: documents.map(p => p.authorId) } },
      { projection: { id: 1, avatarUrl: 1, verified: 1, displayName: 1 } }).toArray();
    const authors = new Map(profiles.map(p => [p.id, p]));
    const data = documents.map((doc) => ({
      ...doc,
      authorAvatar: authors.get(doc.authorId)?.avatarUrl,
      authorVerified: authors.get(doc.authorId)?.verified === true,
      id: String(doc.id ?? doc._id ?? ""),
    })) as unknown as FeedPost[];
    return NextResponse.json({ ok: true, data, cursor: extra && end ? `${end.createdAt}|${end._id}` : null });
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

  const draft = body.draft === true;
  const isAdmin = canAccessAdmin(session.role) && !draft;
  if (spam(`${body.titleEn} ${body.contentEn ?? ""} ${body.contentTa ?? ""}`)) return fail("Repeated text or too many links.");
  if (await db.collection("posts").countDocuments({ authorId: session.userId, createdAt: { $gt: new Date(Date.now()-60000).toISOString() } }) >= 10)
    return fail("Please wait before posting again.", 429);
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
    authorVerified: (await db.collection("profiles").findOne({ id: session.userId }, { projection: { verified: 1 } }))?.verified === true,
    venue: text(body.venue, 160),
    tournament: type === "match" && body.tournament === true,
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
    isDraft: draft,
  };

  try {
    await db.collection(MONGO_COLLECTIONS.posts).insertOne({
      ...created,
      ...(media ? { media } : {}),
      status: draft ? "draft" : isAdmin ? "approved" : "pending",
    });
  } catch {
    return storageUnavailableResponse("The notice was not saved. Please try again later.");
  }
  return NextResponse.json({ ok: true, data: created }, { status: 201 });
}
