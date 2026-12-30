import { NextResponse } from "next/server";
import { ObjectId, type Document } from "mongodb";
import { audience, fail, person, personFields } from "@/lib/community";
import { escapeSearch, sportAffinity } from "@/lib/discovery";
import { discoverer, hiddenPosts, preferences, profileSports } from "@/lib/discovery-db";
import { publishedPostFilter } from "@/lib/post-id";
import { DISTRICTS } from "@/lib/districts";
import { SPORT_IDS } from "@/lib/sport-themes";
import tamil from "@/locales/ta/sports.json";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

export async function GET(request: Request) {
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
    return NextResponse.json({ ok: false, error: "Sign in to search people." }, { status: 401 });
  }

  const url = new URL(request.url);
  const params = url.searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 64);
  const suggested = params.get("suggested") === "1";
  const sportId = params.get("sport");
  const sport = SPORT_IDS.find(id => id === sportId);
  const districtId = params.get("districtId");
  const cursor = params.get("cursor");
  if ((sportId && !sport) || (districtId && !DISTRICTS.some(d => d.id === districtId)) ||
      (cursor && (!ObjectId.isValid(cursor) || suggested))) return fail("Invalid search filter.");
  if ((!query && !suggested && !sport && !districtId) || (query && (query.length < 2 || !query.replace(/^@/, "").trim()))) {
    return NextResponse.json({ ok: true, data: [] });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("People search is temporarily unavailable.");

  try {
    const userId = session.userId;
    const [access, profile] = await Promise.all([
      audience(db, userId), suggested || districtId || sport ? discoverer(db, userId) : null,
    ]);
    const excluded = suggested ? [...access.hidden, ...access.noContact, ...access.following]
      : sport || districtId ? access.hidden : access.blocked;
    const filter: Document = {
      id: { $nin: [userId, ...excluded] }, suspended: { $ne: true }, deleting: { $ne: true },
    };
    if (cursor) filter._id = { $lt: new ObjectId(cursor) };
    if (query) {
      const match = { $regex: escapeSearch(query.replace(/^@/, "")), $options: "i" };
      filter.$or = [{ displayName: match }, { username: match }];
    }
    // District means recent public activity there, never inferred residence or private settings.
    if (districtId || sport) {
      const activity = await db.collection("posts").find({
        ...publishedPostFilter(), ...hiddenPosts(profile), authorId: { $nin: [userId, ...excluded] },
        ...(sport ? { sport } : {}), ...(districtId ? { districtId } : {}),
        type: { $in: ["match", "photo", "reel"] },
      }, { projection: { authorId: 1 }, sort: { createdAt: -1, _id: -1 }, limit: 300 }).toArray();
      const options: Document[] = [{ id: { $in: activity.map(post => post.authorId) } }];
      if (sport && !districtId) options.push({ sports: { $regex: `${sport}|${tamil[sport]}`, $options: "i" } });
      filter.$and = [{ $or: options }];
    }
    const [docs, model] = await Promise.all([
      db.collection(MONGO_COLLECTIONS.profiles).find(filter, {
        limit: suggested ? 80 : 21, sort: { _id: -1 },
        projection: { ...personFields, role: 1, ...(suggested ? { sports: 1 } : {}) },
      }).toArray(),
      suggested ? preferences(db, { userId, profile, access }) : null,
    ]);
    if (model) {
      const score = (doc: Document) => Math.max(0, ...profileSports(doc.sports).map(id => sportAffinity(model, id))) +
        Math.min(30, 10 * (model.authorActivity.get(doc.id) ?? 0)) + (doc.role === "player" ? 5 : 0) + (doc.sports ? 2 : 0);
      docs.sort((a, b) => score(b) - score(a));
    }

    return NextResponse.json({
      ok: true,
      cursor: !suggested && docs.length > 20 ? String(docs[19]._id) : null,
      data: docs.slice(0, suggested ? 6 : 20).map((doc) => {
        const displayName = String(doc.displayName ?? "Arena user");
        const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
        return { ...person(doc), initials, role: String(doc.role ?? "viewer") };
      }),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return storageUnavailableResponse("People search is temporarily unavailable.");
  }
}
