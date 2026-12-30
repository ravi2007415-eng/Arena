import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import type { SessionPayload } from "@/lib/auth-session";
import type { SportId } from "@/lib/arena-types";
import { audience, fail, ok, spam, text } from "@/lib/community";
import { DISTRICTS } from "@/lib/districts";
import { SPORT_IDS } from "@/lib/sport-themes";
import { notify } from "./alerts";

interface Team {
  id: string; ownerId: string; name: string; sport: SportId; normalizedName: string;
  members: string[]; requests: string[]; bio?: string; districtId?: string;
}

export async function updateTeam(db: Db, user: SessionPayload, body: Record<string, unknown>, teamId: string) {
  const { userId } = user;
  const { action } = body;
  const teams = db.collection<Team>("teams");
  if (action === "create" || action === "profile") {
    const bio = text(body.bio, 241), districtId = text(body.districtId);
    if (bio.length > 240 || spam(bio) || (districtId && !DISTRICTS.some(d => d.id === districtId))) return fail("Invalid profile.");
    if (action === "profile") {
      const updated = await teams.updateOne({ id: teamId, ownerId: userId }, { $set: { bio, districtId } });
      return updated.matchedCount ? ok() : fail("Not allowed.", 403);
    }
    const name = text(body.name, 61);
    const sport = SPORT_IDS.find(id => id === body.sport);
    if (name.length < 2 || name.length > 60 || spam(name) || !sport) return fail("Invalid team.");
    if (await teams.countDocuments({ ownerId: userId }) >= 10) return fail("Team limit reached.", 429);
    await teams.createIndex({ sport: 1, normalizedName: 1 }, { unique: true });
    const doc = { id: randomUUID(), ownerId: userId, name, normalizedName: name.toLowerCase(), sport, bio, districtId,
      members: [userId], requests: [], createdAt: new Date().toISOString() };
    try {
      await teams.insertOne(doc);
    } catch (e) {
      if (e && typeof e === "object" && "code" in e && e.code === 11000) return fail("Name taken.", 409);
      throw e;
    }
    return ok({ id: doc.id });
  }
  if (action === "leave") {
    await teams.updateOne({ id: teamId, ownerId: { $ne: userId } }, { $pull: { members: userId, requests: userId } });
    return ok();
  }
  const team = await teams.findOne({ id: teamId });
  const access = await audience(db, userId);
  if (!team || access.noContact.includes(team.ownerId) || access.hidden.includes(team.ownerId)) return fail("Team unavailable.", 404);
  if (action === "apply") {
    if (team.members.includes(userId)) return fail("Already joined.", 409);
    const change = await teams.updateOne({ id: teamId, members: { $ne: userId } }, { $addToSet: { requests: userId } });
    if (change.modifiedCount) await notify(db, user, "team", team, team.ownerId);
    return ok();
  }
  if (team.ownerId !== userId) return fail("Not allowed.", 403);
  const owned = { id: teamId, ownerId: userId };
  if (action === "disband") {
    await teams.deleteOne(owned);
    await db.collection("entries").deleteMany({ teamId });
    return ok();
  }
  const target = text(body.target);
  if (!target || userId === target || access.noContact.includes(target)) return fail("Not allowed.", 403);
  const change = action === "accept"
    ? await teams.updateOne({ ...owned, requests: target }, { $addToSet: { members: target }, $pull: { requests: target } })
    : action === "decline"
      ? await teams.updateOne({ ...owned, requests: target }, { $pull: { requests: target } })
      : await teams.updateOne({ ...owned, members: target }, { $pull: { members: target } });
  if (!change.modifiedCount) return fail("Member or request unavailable.", 409);
  await notify(db, user, "team", team, target);
  return ok();
}
