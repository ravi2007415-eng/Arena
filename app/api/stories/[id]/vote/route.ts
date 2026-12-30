import { audience, fail, member, ok } from "@/lib/community";
import { withResults, type Ballot } from "../../polls";
import { toStory } from "../../serialize";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return member(request, async (db, { userId }) => {
    const { id } = await context.params;
    const choice = (await request.json().catch(() => null))?.choice;
    if (!Number.isInteger(choice) || choice < 0 || choice > 3) return fail("Choose a poll option.");
    const access = await audience(db, userId);
    const doc = await db.collection("stories").findOne({
      id, authorId: { $nin: [...access.hidden, ...access.restricted] },
      expiresAt: { $gt: new Date().toISOString() }, "poll.options": { $exists: true },
    }, { projection: { media: 0, viewers: 0 } });
    if (!doc) return fail("Poll unavailable.", 404);
    if (doc.authorId === userId) return fail("You cannot vote on your own poll.", 403);
    const story = toStory(doc);
    if (!story.poll || choice >= story.poll.options.length) return fail("Choose a poll option.");

    // One ballot per member and story. Retries are idempotent and a new choice replaces the old one.
    const votes = db.collection<Ballot>("storyVotes");
    const key = { _id: `${id}:${userId}` };
    const ballot = { storyId: id, authorId: story.authorId, userId, choice };
    await votes.updateOne(key, story.poll.quiz ? { $setOnInsert: ballot } : { $set: ballot }, { upsert: true });
    const [updated] = await withResults(db, [story], userId);
    return ok({ poll: updated.poll });
  });
}
