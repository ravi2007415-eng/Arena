import { audience, fail, list, member, ok, person, personFields } from "@/lib/community";
import { getMongoDb } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth-session";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { profileLinks } from "@/lib/player-profile";
import { profilePosts } from "@/lib/profile-posts";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const db = await getMongoDb();
    if (!db) return storageUnavailableResponse();
    const session = await getSessionUser(request);
    const uid = session?.userId;
    const { id } = await context.params;
    const handle = id.startsWith("@") ? id.slice(1).toLowerCase() : id.toLowerCase();
    const fields = { projection: { ...personFields, bio: 1, sports: 1, position: 1, achievements: 1,
      experience: 1, team: 1, available: 1, links: 1, pinnedPostIds: 1 } };
    const profiles = db.collection("profiles");
    const profile = (!id.startsWith("@") && await profiles.findOne({ id }, fields)) ||
      await profiles.findOne({ username: handle }, fields);
    const access = await audience(db, uid);
    if (!profile || access.blocked.includes(profile.id)) return fail("Profile not found.", 404);
    const targetId = profile.id;
    const me = uid === targetId;
    const locked = !me && (access.hidden.includes(targetId) || (profile.private === true && !access.following.includes(targetId)));
    const follows = db.collection("follows");
    const requests = db.collection("requests");
    const people = async (ids: string[], includeBlocked = false) => (await db.collection("profiles")
      .find({ id: { $in: ids, $nin: includeBlocked ? [] : access.blocked }, deleting: { $ne: true }, suspended: { $ne: true } },
        { projection: personFields, limit: 500 }).toArray()).map(person);
    const base = { profile: person(profile), locked, following: access.following.includes(targetId),
      requested: !!uid && !!(await requests.findOne({ followerId: uid, targetId })),
      restricted: !!uid && !!(await db.collection("profiles").findOne({ id: uid, restricted: targetId }, { projection: { id: 1 } })) };
    const result = (data: object) => Response.json({ ok: true, ...data }, { headers: { "Cache-Control": "private, no-store" } });
    if (locked) return result(base);
    const [followers, following, highlights, registrations, my, pinnedPosts] = await Promise.all([
      follows.distinct("followerId", { targetId }), follows.distinct("targetId", { followerId: targetId }),
      db.collection("stories").find({ authorId: targetId, highlight: true },
        { projection: { id: 1, authorId: 1, authorName: 1, authorInitials: 1, text: 1, mediaUrl: 1,
          createdAt: 1, expiresAt: 1, video: 1, highlight: 1, style:1, _id: 0 }, limit: 50 }).toArray(),
      db.collection("entries").countDocuments({ userId: targetId, status: "accepted" }),
      me ? db.collection("profiles").findOne({ id: uid }, { projection: { blocked: 1, restricted: 1 } }) : null,
      profilePosts(db, list(profile.pinnedPostIds).slice(0, 3), targetId),
    ]);
    return result({ ...base, profile: { ...base.profile, bio: profile.bio, sports: profile.sports, position: profile.position,
      team: profile.team, experience: profile.experience, available: profile.available === true,
      links: profileLinks(profile.links) ?? [], achievements: profile.achievements, registrations }, highlights, pinnedPosts,
      followers: await people(followers), follows: await people(following),
      ...(me ? { requests: await people(await requests.distinct("followerId", { targetId })),
        blocked: await people(list(my?.blocked), true), restrictions: await people(list(my?.restricted)) } : {}) });
  } catch { return storageUnavailableResponse(); }
}

export async function PATCH(request: Request, context: Context) {
  return member(request, async (db, { userId }) => {
    const { id } = await context.params;
    const action = (await request.json().catch(() => null))?.action;
    if (id === userId || !(await db.collection("profiles").findOne({ id }, { projection: { id: 1 } }))) return fail("Invalid profile.");
    const follows = db.collection("follows");
    if (action === "accept" || action === "decline") {
      const pair = { targetId: userId, followerId: id };
      const requestDoc = await db.collection("requests").findOne(pair);
      if (!requestDoc || (await audience(db, userId)).blocked.includes(id)) return fail("Request unavailable.", 404);
      if (action === "accept") await follows.updateOne(pair, { $setOnInsert: { ...pair, createdAt: new Date().toISOString() } }, { upsert: true });
      await db.collection("requests").deleteOne(pair);
    } else if (["block", "unblock", "restrict", "unrestrict"].includes(action)) {
      const field = action.endsWith("block") ? "blocked" : "restricted";
      await db.collection<{ id: string; blocked: string[]; restricted: string[] }>("profiles").updateOne({ id: userId }, action.startsWith("un")
        ? { $pull: field === "blocked" ? { blocked: id } : { restricted: id } } : { $addToSet: { [field]: id } });
      if (action === "block") {
        const pair = { $or: [{ followerId: id, targetId: userId }, { followerId: userId, targetId: id }] };
        await Promise.all(["requests", "follows"].map(c => db.collection(c).deleteMany(pair)));
      }
    } else return fail("Unknown action.");
    return ok();
  });
}
