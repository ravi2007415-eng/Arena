import { audience, fail, list, member, ok, person, personFields, visiblePost } from "@/lib/community";
import { publishedPostFilter } from "@/lib/post-id";
import { hasPermission } from "@/lib/rbac";
import { matchStart } from "@/lib/sports";
import { notify } from "./alerts";
import { updateScore } from "./scoring";
import { updateTeam } from "./teams";

export async function GET(request: Request) {
  return member(request, async (db, { userId, role }) => {
    const postId = new URL(request.url).searchParams.get("postId");
    const access = await audience(db, userId);
    const posts = await db.collection("posts").find({
      ...publishedPostFilter(postId || undefined),
      type: "match", authorId: { $nin: access.hidden },
    }, { projection: { id: 1, authorId: 1, sport: 1, title: 1, districtId: 1, venue: 1, date: 1, time: 1,
      tournament: 1, matchLevel: 1, result: 1, live: 1, bracket: 1, scoreVersion: 1 },
      sort: { createdAt: -1, _id: -1 }, limit: postId ? 1 : 500 }).toArray();
    const match = postId ? posts[0] : undefined;
    if (postId && !match) return fail("Match unavailable.", 404);
    const owner = match?.authorId === userId;
    const ids = posts.map(p => String(p.id ?? p._id));
    const [entries, prefs] = await Promise.all([
      db.collection("entries").find({ postId: { $in: ids }, userId: owner ? { $nin: access.blocked } : userId },
        { projection: { _id: 0, postId: 1, userId: 1, status: 1, teamId: 1, testPaidINR:1 }, limit: 500 }).toArray(),
      db.collection("reminders").find({ userId, postId: { $in: ids } },
        { projection: { postId: 1, watch: 1, start: 1 } }).toArray(),
    ]);
    const related = { $or: [{ members: userId }, { requests: userId }, { id: { $in: entries.map(e => e.teamId) } }],
      ownerId: { $nin: access.blocked } };
    const [mine, directory] = await Promise.all([
      db.collection("teams").find(related, { limit: 500 }).toArray(),
      postId ? [] : db.collection("teams").find({ ownerId: { $nin: access.hidden } },
        { sort: { createdAt: -1 }, limit: 200 }).toArray(),
    ]);
    const byId = new Map([...mine, ...directory].map(t => [t.id, t]));
    const teams = [...byId.values()].filter(t => !postId || t.ownerId === userId);
    const roster = teams.flatMap(t => [t.ownerId, ...(list(t.members).includes(userId) ? list(t.members) : []),
      ...(t.ownerId === userId ? list(t.requests) : [])]);
    const profiles = await db.collection("profiles").find({ id: { $in: [...roster, ...entries.map(e => e.userId)], $nin: access.blocked } },
      { projection: personFields }).toArray();
    const people = new Map(profiles.map(p => [p.id, person(p)]));
    const preferences = new Map(prefs.map(p => [p.postId, p]));
    const matches = posts.map(({ _id, id, authorId, ...p }) => {
      const key = String(id ?? _id);
      const pref = preferences.get(key);
      return { ...p, id: key, mine: authorId === userId, canInteract: !access.restricted.includes(authorId),
        watching: !!pref?.watch, reminder: !!pref?.start };
    });
    return ok({
      teams: teams.map(t => {
        const joined = list(t.members).includes(userId);
        const mine = t.ownerId === userId;
        return {
          id: t.id, name: t.name, sport: t.sport, bio: t.bio, districtId: t.districtId, mine, joined,
          captain: people.get(t.ownerId), canApply: !access.noContact.includes(t.ownerId) && !access.hidden.includes(t.ownerId),
          requested: list(t.requests).includes(userId), size: list(t.members).length,
          ...(joined ? { members: list(t.members).filter(id => mine || !access.hidden.includes(id)).map(id => people.get(id)).filter(Boolean) } : {}),
          ...(mine ? { requests: list(t.requests).filter(id => !access.noContact.includes(id)).map(id => people.get(id)).filter(Boolean) } : {}),
        };
      }),
      entries: entries.map(e => ({ ...e, player: people.get(e.userId), team: byId.get(e.teamId)?.name })),
      matches, results: posts.flatMap((p, i) => p.result ? [{ id: ids[i], sport: p.sport, result: p.result }] : []),
      reminder: !!match && matches[0].reminder, watching: !!match && matches[0].watching,
      live: match?.live ?? null, bracket: match?.bracket ?? null, scoreVersion: match?.scoreVersion ?? 0,
      canScore: owner && hasPermission(role, "publish:match_notice"), now: Date.now(),
    });
  });
}

export async function POST(request: Request) {
  return member(request, async (db, user) => {
    const { userId } = user;
    const body = await request.json().catch(() => null);
    if (!body || typeof body.action !== "string") return fail("Invalid action.");
    const { action } = body;
    const teamId = typeof body.teamId === "string" ? body.teamId.trim() : "";
    if (["create", "profile", "apply", "accept", "remove", "decline", "leave", "disband"].includes(action))
      return updateTeam(db, user, body, teamId);
    if (typeof body.postId !== "string" || !body.postId || body.postId.length > 100) return fail("Invalid match.");
    const post = await visiblePost(db, body.postId, userId, !["unwatch", "cancel", "withdraw"].includes(action));
    if (!post || post.type !== "match") return fail("Match unavailable.", 404);
    const postId = String(post.id ?? post._id);
    const owner = post.authorId === userId;
    const entries = db.collection("entries");
    const start = matchStart(post.date, post.time);
    const closed = !!(post.result || post.live || post.bracket) || start <= Date.now();
    if (action === "join") {
      if(post.registrationINR)return fail("Checkout required.",402);
      if (closed) return fail("Registration closed.", 409);
      if (post.tournament && !await db.collection("teams").findOne({ id: teamId, ownerId: userId, sport: post.sport }))
        return fail("Select your team.");
      const change = await db.collection<{ _id: string; postId: string; userId: string; status: string; teamId: string }>("entries")
        .updateOne({ _id: `${postId}:${post.tournament ? teamId : userId}` }, { $setOnInsert: {
          postId, userId, teamId: post.tournament ? teamId : "", status: post.tournament ? "pending" : "accepted",
        } }, { upsert: true });
      if (change.upsertedCount) await notify(db, user, "registration", post, post.authorId);
    } else if (action === "withdraw") {
      if (post.bracket || post.live || post.result) return fail("Registration locked.", 409);
      await entries.deleteMany({ userId, postId, teamId });
    } else if (owner && ["approve", "reject"].includes(action) && post.tournament && teamId) {
      if (post.bracket || post.live || post.result) return fail("Registration locked.", 409);
      const access = await audience(db, userId);
      const entry = await entries.findOneAndUpdate({ postId, teamId, status: "pending", userId: { $nin: access.noContact } },
        { $set: { status: action === "approve" ? "accepted" : "rejected", reviewedAt: new Date().toISOString() } });
      if (!entry) return fail("Application unavailable.", 409);
      await notify(db, user, "registration", post, entry.userId);
    } else if (["watch", "unwatch", "remind", "cancel"].includes(action)) {
      const prefs = db.collection("reminders");
      const key = { postId, userId };
      if (action === "remind") {
        if (post.result || post.live || !Number.isFinite(start) || start <= Date.now()) return fail("Upcoming match date required.");
        await prefs.updateOne(key, { $set: { sent: false, due: start - 3600000, start } }, { upsert: true });
      } else if (action === "watch") {
        if (post.result) return fail("Match finished.", 409);
        await prefs.updateOne(key, { $set: { watch: true } }, { upsert: true });
      } else {
        const unset = action === "unwatch" ? { watch: "" } : { sent: "", due: "", start: "" };
        await prefs.updateMany(key, { $unset: unset });
        await prefs.deleteMany({ ...key, start: { $exists: false }, watch: { $exists: false } });
      }
    } else if (owner && hasPermission(user.role, "publish:match_notice") && ["live", "result", "bracket", "fixture"].includes(action)) {
      return updateScore(db, user, post, body);
    } else return fail("Not allowed.", 403);
    return ok();
  });
}
