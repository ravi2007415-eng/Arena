import { ObjectId, type Db } from "mongodb";
import type { FeedPost, PostType } from "./arena-types";

export const published = {
  approved: true, isDraft: { $ne: true }, archived: { $ne: true },
  type: { $in: ["match", "photo", "reel"] as PostType[] },
};

// Both pins and saved items are references, never snapshots of post visibility.
export async function profilePosts(db: Db, ids: string[], author: string | { $nin: string[] }) {
  if (!ids.length) return [];
  const docs = await db.collection<FeedPost>("posts").find({
    ...published, authorId: author,
    $or: [{ id: { $in: ids } }, { _id: { $in: ids.filter(id => ObjectId.isValid(id)).map(id => new ObjectId(id)) } }],
  }, { projection: { id: 1, authorId: 1, title: 1, sport: 1, mediaKind: 1, mediaUrl: 1,
    approved: 1, type: 1, createdAt: 1, authorName: 1, authorInitials: 1, authorRole: 1,
    authorVerified: 1, matchLevel: 1, districtId: 1, content: 1, supportCount: 1 } }).toArray();
  const byId = new Map(docs.map(({ _id, ...post }) => {
    const id = String(post.id ?? _id);
    return [id, { ...post, id, comments: [] }];
  }));
  return ids.flatMap(id => byId.get(id) ?? []);
}
