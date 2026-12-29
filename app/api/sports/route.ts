import { randomUUID } from "node:crypto";
import { audience, fail, list, member, ok, person, personFields, spam, text, visiblePost } from "@/lib/community";
import { SPORT_IDS } from "@/lib/sport-themes";

export async function GET(request: Request) {
  return member(request, async (db, { userId }) => {
    const postId = new URL(request.url).searchParams.get("postId");
    const access = await audience(db, userId);
    const teams = await db.collection("teams").find({ ownerId: { $nin: access.blocked } }, { sort: { createdAt: -1 }, limit: 200 }).toArray();
    const roster = teams.flatMap(t => t.ownerId === userId ? [...list(t.members), ...list(t.requests)] : []);
    const match = postId ? await visiblePost(db, postId, userId) : null;
    if (postId && match?.type !== "match") return fail("Match unavailable.", 404);
    const entries = await db.collection("entries").find({
      ...(postId ? { postId } : {}), ...(match?.authorId === userId ? { userId: { $nin: access.blocked } } : { userId }),
    }, { projection: { _id: 0 }, limit: 500 }).toArray();
    const profiles = await db.collection("profiles").find({ id: { $in: [...roster, ...entries.map(e => e.userId)], $nin: access.blocked } },
      { projection: personFields }).toArray();
    const people = new Map(profiles.map(p => [p.id, person(p)]));
    const results = postId
      ? (match?.result ? [{ id: String(match.id ?? match._id), sport: match.sport, result: match.result }] : [])
      : await db.collection("posts").find({ type: "match", approved: true, archived: { $ne: true },
        isDraft: { $ne: true }, authorId: { $nin: access.hidden }, result: { $exists: true } },
        { projection: { id: 1, result: 1, sport: 1, _id: 0 }, sort: { createdAt: -1 }, limit: 500 }).toArray();
    return ok({
      teams: teams.map(t => ({
        id: t.id, name: t.name, sport: t.sport, mine: t.ownerId === userId,
        joined: list(t.members).includes(userId), requested: list(t.requests).includes(userId),
        size: list(t.members).length,
        ...(t.ownerId === userId ? { members: list(t.members).map(id => people.get(id)).filter(Boolean),
          requests: list(t.requests).map(id => people.get(id)).filter(Boolean) } : {}),
      })),
      entries: entries.map(e => ({ ...e, player: people.get(e.userId), team: teams.find(t => t.id === e.teamId)?.name })),
      results, reminder: !!postId && !!await db.collection("reminders").findOne({ postId, userId }),
      now: Date.now(),
    });
  });
}

export async function POST(request: Request) {
  return member(request, async (db, user) => {
    const { userId } = user;
    const body = await request.json().catch(() => null);
    if (!body) return fail("Invalid action.");
    const { action } = body;
    const teamId = text(body.teamId);
    const postId = text(body.postId);
    const teams = db.collection<{ id: string; ownerId: string; name: string; sport: string; normalizedName: string; members: string[]; requests: string[] }>("teams");
    if (action === "create") {
      const name = text(body.name, 60);
      if (name.length < 2 || spam(name) || !SPORT_IDS.includes(body.sport)) return fail("Invalid team.");
      if (await teams.countDocuments({ ownerId: userId }) >= 10) return fail("Team limit reached.", 429);
      await teams.createIndex({ sport: 1, normalizedName: 1 }, { unique: true });
      const doc = { id: randomUUID(), ownerId: userId, name, normalizedName: name.toLowerCase(), sport: body.sport,
        members: [userId], requests: [], createdAt: new Date().toISOString() };
      if (await teams.findOne({ sport: doc.sport, normalizedName: doc.normalizedName })) return fail("Name taken.", 409);
      await teams.insertOne(doc);
      return ok({ id: doc.id });
    }
    if (["apply","accept","remove","decline","leave","disband"].includes(action)) {
      const team = await teams.findOne({ id: teamId });
      const target = action === "leave" ? userId : text(body.target);
      const access = await audience(db, userId);
      if (!team || access.noContact.includes(team.ownerId)) return fail("Team unavailable.", 404);
      const owner = team.ownerId === userId;
      if (action === "apply" && !list(team.members).includes(userId)) {
        await teams.updateOne({ id: teamId }, { $addToSet: { requests: userId } });
      } else if (owner && action === "disband") {
        await teams.deleteOne({ id: teamId, ownerId: userId });
        await db.collection("entries").deleteMany({ teamId });
      } else if ((owner || action === "leave") && target && target !== team.ownerId) {
        if (action === "accept" && !access.blocked.includes(target)) {
          await teams.updateOne({ id: teamId, requests: target }, { $addToSet: { members: target }, $pull: { requests: { $in: [target] } } });
        } else await teams.updateOne({ id: teamId }, { $pull: { requests: { $in: [target] }, members: { $in: [target] } } });
      } else return fail("Not allowed.", 403);
      return ok();
    }
    const post = await visiblePost(db, postId, userId, true);
    if (!post || post.type !== "match") return fail("Match unavailable.", 404);
    const owner = post.authorId === userId;
    const entries = db.collection("entries");
    const start = Date.parse(`${post.date}T${post.time || "09:00"}:00+05:30`);
    if (action === "join") {
      if (post.result || start <= Date.now()) return fail("Registration closed.", 409);
      if (post.tournament && !await teams.findOne({ id: teamId, ownerId: userId, sport: post.sport })) return fail("Select your team.");
      const filter = post.tournament ? { teamId, postId } : { userId, postId };
      await db.collection<{ _id: string; postId: string; userId: string; status: string; teamId: string }>("entries")
        .updateOne({ _id: `${postId}:${post.tournament ? teamId : userId}` }, { $setOnInsert: {
          ...filter, userId, teamId: post.tournament ? teamId : "", status: post.tournament ? "pending" : "accepted",
        } }, { upsert: true });
    } else if (action === "withdraw") {
      await entries.deleteMany({ userId, postId, teamId });
    } else if (owner && ["approve", "reject"].includes(action) && post.tournament && teamId) {
      await entries.updateOne({ postId, teamId }, { $set: { status: action === "approve" ? "accepted" : "rejected" } });
    } else if (action === "remind") {
      if (!Number.isFinite(start) || start <= Date.now()) return fail("Upcoming match date required.");
      await db.collection("reminders").updateOne({ postId, userId }, { $set: { postId, userId, sent: false, due: start-3600000, start } }, { upsert: true });
    } else if (action === "cancel") {
      await db.collection("reminders").deleteMany({ postId, userId });
    } else if (owner && action === "result") {
      const home = text(body.home, 60), away = text(body.away, 60);
      const { a,b } = body;
      if (!home || !away || home.toLowerCase() === away.toLowerCase() || ![a,b].every(n => Number.isInteger(n) && n >= 0 && n <= 100000)) return fail("Invalid score.");
      await db.collection("posts").updateOne({ id: postId, authorId: userId }, { $set: { result: { home, away, a, b } } });
    } else return fail("Not allowed.", 403);
    return ok();
  });
}
