import type { Db, Document } from "mongodb";
import type { SessionPayload } from "@/lib/auth-session";
import { audience, fail, ok, spam, text } from "@/lib/community";
import { publishedPostFilter } from "@/lib/post-id";
import { advance, type Bracket, knockout, validScore } from "@/lib/sports";
import { notify } from "./alerts";

export async function updateScore(db: Db, user: SessionPayload, post: Document, body: Record<string, unknown>) {
  const { action, a, b } = body;
  const postId = String(post.id ?? post._id);
  const bracket = post.bracket as Bracket | undefined;
  const version = post.scoreVersion ?? 0;
  if (body.scoreVersion !== undefined && version !== body.scoreVersion) return fail("Score changed. Refresh first.", 409);
  const changes: Document = {};
  let alert: "live" | "result" | undefined;
  if (action === "bracket") {
    if (!post.tournament || bracket || post.live || post.result) return fail("Bracket unavailable.", 409);
    const access = await audience(db, user.userId);
    const accepted = await db.collection("entries").find({ postId, status: "accepted", userId: { $nin: access.noContact } },
      { sort: { reviewedAt: 1, _id: 1 }, limit: 33 }).toArray();
    const teams = await db.collection("teams").find({ id: { $in: accepted.map(e => e.teamId) }, sport: post.sport },
      { projection: { id: 1, name: 1, ownerId: 1 } }).toArray();
    const names = accepted.flatMap(e => {
      const team = teams.find(t => t.id === e.teamId && t.ownerId === e.userId);
      return team ? [team.name] : [];
    });
    changes.bracket = knockout(names);
    if (!changes.bracket || names.length !== accepted.length) return fail("Approve 2–32 eligible teams first.", 409);
  } else {
    const mvp = text(body.mvp, 81);
    if (!validScore(a) || !validScore(b) || mvp.length > 80 || spam(mvp)) return fail("Invalid score.");
    const fixture = bracket?.flat().find(f => f.id === body.fixtureId);
    if (bracket && (!fixture?.home || !fixture.away || fixture.result || action === "result" ||
      (post.live && post.live.fixtureId !== fixture.id))) return fail("Fixture unavailable.", 409);
    if (!bracket && (body.fixtureId || action === "fixture")) return fail("Bracket unavailable.", 409);
    const home = fixture?.home ?? text(body.home, 61), away = fixture?.away ?? text(body.away, 61);
    if (!home || !away || home.length > 60 || away.length > 60 || spam(home) || spam(away) ||
      home.toLowerCase() === away.toLowerCase()) return fail("Invalid teams.");
    if (action === "live") {
      if (post.result) return fail("Match finished.", 409);
      changes.live = { home, away, a, b, ...(fixture && { fixtureId: fixture.id }), updatedAt: new Date().toISOString() };
      if (!post.live) alert = "live";
    } else if (fixture && bracket) {
      const progress = advance(bracket, fixture.id, a, b, mvp);
      if (!progress) return fail("A knockout game needs a winner.");
      changes.bracket = progress.bracket;
      if (progress.final) changes.result = progress.result;
      alert = "result";
    } else {
      changes.result = { home, away, a, b, ...(mvp && { mvp }) };
      if (!post.result) alert = "result";
    }
  }
  // Compare and swap so two scorekeepers cannot silently overwrite a round.
  const updated = await db.collection("posts").updateOne({
    ...publishedPostFilter(postId), _id: post._id, type: "match", authorId: user.userId,
    scoreVersion: version || { $exists: false },
  }, { $set: changes, $inc: { scoreVersion: 1 }, ...(changes.live ? {} : { $unset: { live: "" } }) });
  if (!updated.modifiedCount) return fail("Match changed. Refresh first.", 409);
  if (alert) await notify(db, user, alert, { ...post, id: postId });
  return ok({ scoreVersion: version + 1, ...changes });
}
