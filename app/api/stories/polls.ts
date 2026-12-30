import type { Db } from "mongodb";
import { pollResults, type ExtendedStory } from "@/lib/story-features";

// Keep individual ballots out of story documents (also returned by profile highlights).
export interface Ballot {
  _id: string;
  storyId: string;
  authorId: string;
  userId: string;
  choice: number;
}

export async function withResults(db: Db, stories: ExtendedStory[], userId?: string) {
  const ids = stories.filter(s => s.poll).map(s => s.id);
  if (!ids.length) return stories;
  const rows = await db.collection<Ballot>("storyVotes").aggregate<{
    storyId: string; choice: number; count: number; mine: number;
  }>([
    { $match: { storyId: { $in: ids } } },
    { $group: {
      _id: { storyId: "$storyId", choice: "$choice" },
      count: { $sum: 1 },
      mine: { $max: { $cond: [{ $eq: ["$userId", { $literal: userId ?? null }] }, 1, 0] } },
    } },
    { $project: { _id: 0, storyId: "$_id.storyId", choice: "$_id.choice", count: 1, mine: 1 } },
  ]).toArray();
  return stories.map(s => {
    if (!s.poll) return s;
    const poll = pollResults(s.poll, rows.filter(r => r.storyId === s.id));
    if (poll.quiz && s.authorId !== userId && poll.myVote === null) {
      delete poll.answer;
      poll.counts.fill(0);
    }
    return { ...s, poll };
  });
}
