import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { audience, fail, list, spam, text } from "@/lib/community";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { contactError, inbox, presentThreads } from "../thread";

function initialsOf(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "AR";
}

function pairKeyFor(a: string, b: string): string {
  return [a, b].sort().join(":");
}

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
    return NextResponse.json({ ok: false, error: "Sign in to view messages." }, { status: 401 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Messages are temporarily unavailable.");

  try {
    const { noContact } = await audience(db, session.userId);
    const docs = await inbox(db, session.userId, noContact);
    return NextResponse.json({ ok: true, data: await presentThreads(db, docs, session.userId) });
  } catch {
    return storageUnavailableResponse("Messages are temporarily unavailable.");
  }
}

export async function POST(request: Request) {
  const { session, unavailable } = await readSession(request);
  if (unavailable) return storageUnavailableResponse("Account storage is temporarily unavailable.");
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in to start a conversation." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { targetId?: string; groupName?: string; members?: string[] } | null;
  const targetId = typeof body?.targetId === "string" ? body.targetId.trim() : "";
  if (!body?.members && (!targetId || targetId === session.userId)) {
    return NextResponse.json({ ok: false, error: "Choose another person." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The conversation was not created.");

  try {
    const profiles = db.collection(MONGO_COLLECTIONS.profiles);
    if (body?.members) {
      const ids = [...new Set(list(body.members))];
      const groupName = text(body.groupName, 61);
      if (!groupName || groupName.length > 60 || spam(groupName) || ids.length < 2 || ids.length > 9 ||
          ids.length !== body.members.length || ids.includes(session.userId)) return fail("Invalid group.");
      const participantIds = [session.userId, ...ids];
      const members = await profiles.find({ id: { $in: participantIds }, suspended: { $ne:true }, deleting: { $ne:true },
        blocked: { $nin:participantIds }, restricted: { $nin:participantIds } }, { projection:{ id:1,displayName:1 } }).toArray();
      if (members.length !== participantIds.length) return fail("Messages unavailable.",403);
      for (const id of ids) {
        const denied = await contactError(db, session.userId, id);
        if (denied) return denied;
      }
      const groups = db.collection("conversations");
      if (await groups.countDocuments({ creatorId: session.userId, createdAt: { $gt: new Date(Date.now()-3600000).toISOString() } }) >= 10)
        return fail("Group limit reached.",429);
      const now = new Date().toISOString();
      const doc = { id:randomUUID(), groupName, creatorId:session.userId, participantIds, createdAt:now,lastMessageAt:now,
        participants:members.map(p=>({id:p.id,name:p.displayName,initials:initialsOf(p.displayName)})) };
      await groups.insertOne(doc);
      const [data] = await presentThreads(db,[doc],session.userId);
      return NextResponse.json({ok:true,data},{status:201});
    }
    const targetFilter = ObjectId.isValid(targetId)
      ? { $or: [{ id: targetId }, { _id: new ObjectId(targetId) }] }
      : { id: targetId };
    const target = await profiles.findOne(targetFilter, { projection: { id: 1, displayName: 1 } });
    if (!target) {
      return NextResponse.json({ ok: false, error: "Person not found." }, { status: 404 });
    }
    const targetUserId = String(target.id ?? target._id);
    if (targetUserId === session.userId) return fail("Choose another person.");
    if ((await audience(db,session.userId)).noContact.includes(targetUserId)) return fail("Messages unavailable.", 403);
    const targetName = String(target.displayName ?? "Arena user");

    const conversations = db.collection(MONGO_COLLECTIONS.conversations);
    const pairKey = pairKeyFor(session.userId, targetUserId);
    const denied = await contactError(db, session.userId, targetUserId);
    if (denied) return denied;

    const now = new Date().toISOString();
    const doc = {
      id: randomUUID(),
      pairKey,
      participantIds: [session.userId, targetUserId],
      participants: [
        { id: session.userId, name: session.displayName, initials: initialsOf(session.displayName) },
        { id: targetUserId, name: targetName, initials: initialsOf(targetName) },
      ],
      lastMessage: "",
      lastMessageAt: now,
      createdAt: now,
    };
    await conversations.createIndex({ pairKey: 1 }, { unique: true, sparse: true });
    const result = await conversations.findOneAndUpdate({ pairKey }, { $setOnInsert: doc }, { upsert: true, returnDocument: "after" });
    if (!result || !result.participantIds?.includes(session.userId) || !result.participantIds.includes(targetUserId))
      return fail("Messages unavailable.", 403);
    const [data] = await presentThreads(db, [result], session.userId);
    return NextResponse.json({ ok: true, data }, { status: result.id === doc.id ? 201 : 200 });
  } catch {
    return storageUnavailableResponse("The conversation was not created.");
  }
}
