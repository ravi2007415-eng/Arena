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
import { notifyCaptionMentions } from "@/lib/mentions";
import { decodeRanked, position } from "@/lib/discovery";
import { discoverer, hiddenPosts, latestPage, personalizedPage, preferences, recentTrends, searchConditions } from "@/lib/discovery-db";
import { checkoutMode } from "@/lib/test-checkout";
import { publishedPostFilter } from "@/lib/post-id";
import { validPublishTime } from "@/lib/post-schedule";

export async function GET(request: Request) {
  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Match notices are temporarily unavailable. No data was changed.");

  const url = new URL(request.url);
  const authorId = url.searchParams.get("authorId")?.trim() ?? "";
  const type = url.searchParams.get("type");
  const filter: Record<string, unknown> = { ...publishedPostFilter() };
  filter.type = type === "feed" || type === "reels" ? { $in: ["match", "photo", "reel"] } : "match";
  if (type === "reels") filter.mediaKind = "video";
  if (url.searchParams.get("matches")==="1") filter.type = "match";
  try {
    const session = await getSessionUser(request);
    const discovery = !authorId && (type === "feed" || type === "reels");
    const userId = session?.userId;
    const [access, profile] = await Promise.all([audience(db, userId), discovery ? discoverer(db, userId) : null]);
    Object.assign(filter, hiddenPosts(profile));
    const param = (key: string) => url.searchParams.get(key);
    const limit = Math.max(1, Math.min(100, Number.parseInt(param("limit") ?? "") || (authorId || !type ? 100 : 18)));
    filter.authorId = { $nin: access.hidden };
    if (authorId) {
      if (access.hidden.includes(authorId)) return NextResponse.json({ ok: true, data: [] });
      filter.authorId = authorId;
      if (session?.userId === authorId) {
        delete filter.approved;
        if (param("library") === "1") {
          delete filter.archived;
          delete filter.isDraft;
          delete filter.publishAt;
        }
      }
    } else if (param("following") === "1") filter.authorId = { $in: access.following, $nin: access.hidden };
    for (const field of ["sport", "districtId"]) if (param(field)) filter[field] = param(field);
    const q = text(param("q"), 64);
    const tag = (param("tag")?.trim() || (q.startsWith("#") ? q : "")).replace(/^#/, "");
    if (tag && !/^[\p{L}\p{M}\p{N}_]{1,63}$/u.test(tag)) return fail("Invalid tag.");
    Object.assign(filter, searchConditions(q, tag, param("tagged") === "1" || q === "#"));
    const ranked = discovery && type === "feed" && param("rank") === "forYou" &&
      param("following") !== "1" && param("matches") !== "1";
    const token = param("cursor");
    const rankedCursor = token && ranked ? decodeRanked(token) : null;
    const parts = token && !ranked ? token.split("|") : [];
    const older = parts.length === 2 ? position(parts[0], parts[1]) : null;
    if (token && !rankedCursor && !older) return fail("Invalid cursor.");
    const viewer = { userId, access, profile };
    const trends = discovery && !token && param("discover") === "1";
    const model = trends ? preferences(db, viewer) : undefined;
    const [{ documents, cursor }, trending] = await Promise.all([
      ranked ? personalizedPage(db, filter, limit, viewer, rankedCursor, model)
        : latestPage(db, filter, limit, older),
      // A timeout in the optional trends query must not discard an authorized page.
      trends ? recentTrends(db, filter, model).catch(() => []) : undefined,
    ]);
    const authorIds = [...new Set(documents.map(p => p.authorId))];
    const profiles = authorIds.length ? await db.collection("profiles").find({ id: { $in: authorIds } },
      { projection: { id: 1, avatarUrl: 1, verified: 1 } }).toArray() : [];
    const authors = new Map(profiles.map(p => [p.id, p]));
    const data = documents.map((doc) => ({
      ...doc,
      ...(doc.publishAt && { scheduled: Date.parse(doc.publishAt) > Date.now() }),
      authorAvatar: authors.get(doc.authorId)?.avatarUrl,
      authorVerified: authors.get(doc.authorId)?.verified === true,
      id: String(doc.id ?? doc._id ?? ""),
    })) as unknown as FeedPost[];
    return NextResponse.json({ ok: true, data, cursor, trending }, { headers: { "Cache-Control": "private, no-store" } });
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

  const input = await readPostInput(request, { gallery: true });
  if (input instanceof Response) return input;
  const { body, media, alts } = input;
  const type = body.type ?? "match";
  const mediaKind = media?.mime.startsWith("video/") ? "video" : "image";
  const amount=body.registrationINR;
  if(amount!==undefined&&(type!=="match"||body.tournament!==true||typeof amount!=="number"||
    !Number.isInteger(amount)||amount<50||amount>100000))return fail("Invalid tournament fee.");
  if(amount && !checkoutMode(request))
    return fail("Test checkout is not configured.",503);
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
  const publishAt = body.publishAt;
  if (publishAt !== undefined && (draft || !validPublishTime(publishAt,
    type === "match" && typeof body.date === "string" ? body.date : undefined,
    typeof body.time === "string" ? body.time : undefined))) {
    return fail("Choose a future time within 365 days, before the match starts.");
  }
  const isAdmin = canAccessAdmin(session.role) && !draft;
  if (spam([body.titleEn, body.titleTa, body.contentEn, body.contentTa, body.subtitles, ...alts].join(" "))) {
    return fail("Repeated text or too many links.");
  }
  const recent = new Date(Date.now() - 60000).toISOString();
  if (await db.collection("posts").countDocuments({ authorId: session.userId, $or: [
    { submittedAt: { $gt: recent } }, { submittedAt: { $exists: false }, createdAt: { $gt: recent } },
  ] }) >= 10)
    return fail("Please wait before posting again.", 429);
  const title = body.titleEn.trim();
  const id = randomUUID();
  const mediaPath = `/api/posts/${id}/media`;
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
    ...(amount && {registrationINR:amount}),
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
    mediaUrl: media ? mediaPath : typeof body.mediaUrl === "string" && /^https?:\/\//i.test(body.mediaUrl.trim())
      ? body.mediaUrl.trim()
      : undefined,
    ...(alts[0] && { alt: alts[0] }),
    ...(typeof body.subtitles === "string" && body.subtitles.trim() && { subtitles: body.subtitles.trim() }),
    ...(typeof body.coverTime === "number" && { coverTime: body.coverTime }),
    ...(media?.attachments && {
      gallery: Array.from({ length: media.attachments.length + 1 }, (_, index) => ({
        url: index ? `${mediaPath}?index=${index}` : mediaPath,
        kind: "image" as const,
        ...(alts[index] && { alt: alts[index] }),
      })),
    }),
    date: typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : undefined,
    time: typeof body.time === "string" && /^\d{2}:\d{2}$/.test(body.time) ? body.time : undefined,
    entryFee: amount ? {en:`₹${amount} (test)`,ta:`₹${amount} (சோதனை)`} : typeof body.entryFeeEn === "string" && body.entryFeeEn.trim()
      ? {
          en: body.entryFeeEn.trim(),
          ta: typeof body.entryFeeTa === "string" && body.entryFeeTa.trim()
            ? body.entryFeeTa.trim()
            : body.entryFeeEn.trim(),
        }
      : undefined,
    supportCount: 0,
    comments: [],
    createdAt: publishAt ?? new Date().toISOString(),
    ...(publishAt && { publishAt }),
    approved: isAdmin,
    isDraft: draft,
  };

  try {
    await db.collection(MONGO_COLLECTIONS.posts).insertOne({
      ...created,
      submittedAt: new Date().toISOString(),
      ...(publishAt && { mentionsDue: true }),
      ...(media ? { media } : {}),
      status: draft ? "draft" : isAdmin ? "approved" : "pending",
    });
  } catch {
    return storageUnavailableResponse("The notice was not saved. Please try again later.");
  }
  if (created.approved && !publishAt) await notifyCaptionMentions(db, created);
  return NextResponse.json({ ok: true, data: created }, { status: 201 });
}
