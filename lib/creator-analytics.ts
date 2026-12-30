import type { Db } from "mongodb";
import { publishedPostFilter } from "./post-id";
import type { LocalizedText } from "./arena-types";

export interface Engagement {
  views: number;
  likes: number;
  comments: number;
  saves: number;
  registrations: number;
  interactions: number;
}

export interface CreatorReport {
  total: number;
  totals: Engagement;
  posts: (Engagement & { id: string; title: LocalizedText; createdAt: string; video: boolean; match: boolean })[];
  more: boolean;
}

// Some records (including views and entries) have no timestamp. The period
// always selects posts by publication date, never an invented activity date.
export function reportOptions(params: URLSearchParams) {
  const days = Number(params.get("days") ?? 0);
  const page = Number(params.get("page") ?? 1);
  const sort = params.get("sort") ?? "recent";
  if (![0, 30, 90].includes(days) || !Number.isInteger(page) || page < 1 || page > 10000 ||
      (sort !== "recent" && sort !== "views" && sort !== "interactions" && sort !== "saves")) return null;
  return { days, page, sort } as const;
}

export async function creatorReport(db: Db, userId: string, blocked: string[],
  options: NonNullable<ReturnType<typeof reportOptions>>): Promise<CreatorReport> {
  const { days, page, sort } = options;
  const excluded = [userId, ...blocked];
  const cursor = db.collection("posts").find({
    authorId: userId, ...publishedPostFilter(),
    type: { $in: ["match", "photo", "reel"] },
    ...(days ? { createdAt: { $gte: new Date(Date.now() - days * 86400000).toISOString() } } : {}),
  }, { projection: { id: 1, title: 1, type: 1, mediaKind: 1, createdAt: 1 },
    sort: { createdAt: -1, _id: -1 }, maxTimeMS: 10000 });
  const totals: Engagement = { views: 0, likes: 0, comments: 0, saves: 0, registrations: 0, interactions: 0 };
  const posts: CreatorReport["posts"] = [];
  const batch: CreatorReport["posts"] = [];
  // Count in MongoDB, without returning viewer identities, comment text or media.
  async function count(name: string, ids: string[], unique = true) {
    const key = name === "saved_items" ? "itemId" : "postId";
    const actor = name === "comments" ? "authorId" : "userId";
    const counts = await db.collection(name).aggregate<{ _id: string; n: number }>([
      { $match: { [key]: { $in: ids }, [actor]: { $type: "string", $nin: excluded },
        ...(name === "entries" ? { status: "accepted" } : {}) } },
      ...(unique ? [{ $group: { _id: { post: `$${key}`, user: `$${actor}` } } }] : []),
      { $group: { _id: unique ? "$_id.post" : `$${key}`, n: { $sum: 1 } } },
    ], { maxTimeMS: 10000 }).toArray();
    return new Map(counts.map(row => [row._id, row.n]));
  }
  async function flush() {
    const ids = batch.map(post => post.id);
    const [likes, views, comments, saves, entries] = await Promise.all([
      count("likes", ids), count("views", ids), count("comments", ids, false),
      count("saved_items", ids), count("entries", ids, false),
    ]);
    for (const post of batch) {
      post.likes = likes.get(post.id) ?? 0;
      post.views = post.video ? views.get(post.id) ?? 0 : 0;
      post.comments = comments.get(post.id) ?? 0;
      post.saves = saves.get(post.id) ?? 0;
      post.registrations = post.match ? entries.get(post.id) ?? 0 : 0;
      post.interactions = post.likes + post.comments + post.saves;
      for (const key of Object.keys(totals) as (keyof Engagement)[]) totals[key] += post[key];
      posts.push(post);
    }
    batch.length = 0;
  }
  for await (const post of cursor) {
    batch.push({ ...totals, id: String(post.id ?? post._id), title: post.title, createdAt: post.createdAt,
      video: post.mediaKind === "video", match: post.type === "match" });
    if (batch.length === 500) await flush();
  }
  if (batch.length) await flush();
  if (sort !== "recent") posts.sort((a, b) => b[sort] - a[sort]);
  const end = page * 20;
  return { total: posts.length, totals, posts: posts.slice(end - 20, end), more: posts.length > end };
}
