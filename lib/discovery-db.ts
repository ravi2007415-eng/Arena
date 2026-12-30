import { ObjectId, type Db, type Document, type WithId } from "mongodb";
import { list } from "./community";
import { publishedPostFilter } from "./post-id";
import { DISTRICTS } from "./districts";
import { SPORT_IDS } from "./sport-themes";
import tamil from "@/locales/ta/sports.json";
import {
  encodeRanked, escapeSearch, learn, rank, RANK_WINDOW, signals, tagPattern, trending,
  type Position, type RankedCursor, type TrendSource,
} from "./discovery";

const order = { createdAt: -1, _id: -1 } as const;
const objects = (ids: string[]) => ids.filter(id => ObjectId.isValid(id)).map(id => new ObjectId(id));

export function discoverer(db: Db, userId?: string) {
  return userId ? db.collection("profiles").findOne({ id: userId }, {
    projection: { sports: 1, preferredSports: 1, preferredDistricts: 1, interests: 1, hiddenPostIds: 1 },
  }) : null;
}

export function hiddenPosts(profile: Document | null) {
  const ids = list(profile?.hiddenPostIds);
  return ids.length ? { id: { $nin: ids }, _id: { $nin: objects(ids) } } : {};
}

export function profileSports(value: unknown) {
  const input = (typeof value === "string" ? value : list(value).join(" ")).toLowerCase();
  return SPORT_IDS.filter(id => input.includes(id) || input.includes(tamil[id]));
}

export function searchConditions(query: string, tag: string, tagged: boolean) {
  const fields = ["title.en", "title.ta", "content.en", "content.ta"];
  if (tag || tagged) {
    return { $or: fields.map(key => ({ [key]: { $regex: tagPattern(tag), $options: "i" } })) };
  }
  if (!query) return {};
  const regex = { $regex: escapeSearch(query), $options: "i" };
  const options: Document[] = [...fields, "authorName.en", "authorName.ta", "districtId", "sport", "venue"]
    .map(key => ({ [key]: regex }));
  const sports = SPORT_IDS.filter(id => tamil[id].includes(query));
  const districts = DISTRICTS.filter(d => d.name.ta.includes(query));
  if (sports.length) options.push({ sport: { $in: sports } });
  if (districts.length) options.push({ districtId: { $in: districts.map(d => d.id) } });
  return { $or: options };
}

interface Viewer {
  userId?: string;
  profile: Document | null;
  access: { hidden: string[]; following: string[] };
}

export async function preferences(db: Db, { userId, profile, access }: Viewer) {
  const model = signals([
    ...profileSports(profile?.sports), ...profileSports(profile?.interests), ...list(profile?.preferredSports),
  ], list(profile?.preferredDistricts), access.following);
  if (!userId) return model;
  const [likes, saves] = await Promise.all([
    db.collection("likes").find({ userId }, { projection: { postId: 1 }, sort: order, limit: 40 }).toArray(),
    db.collection("saved_items").find({ userId }, {
      projection: { itemId: 1 }, sort: { updatedAt: -1, _id: -1 }, limit: 40,
    }).toArray(),
  ]);
  const liked = new Set(list(likes.map(item => item.postId)));
  const saved = new Set(list(saves.map(item => item.itemId)));
  const ids = [...liked, ...saved];
  if (!ids.length) return model;
  const history = await db.collection("posts").find({
    ...publishedPostFilter(), ...hiddenPosts(profile), authorId: { $nin: access.hidden },
    $or: [{ id: { $in: ids } }, { _id: { $in: objects(ids) } }],
  }, { projection: { id: 1, sport: 1, authorId: 1 } }).toArray();
  for (const post of history) {
    const id = String(post.id ?? post._id);
    learn(model, { sport: post.sport, authorId: post.authorId }, Number(liked.has(id)) + 2 * Number(saved.has(id)));
  }
  return model;
}

function before(filter: Document, older: Position | null) {
  if (!older) return filter;
  return { $and: [filter, { $or: [
    { createdAt: { $lt: older.date } }, { createdAt: older.date, _id: { $lt: new ObjectId(older.id) } },
  ] }] };
}

export async function latestPage(db: Db, filter: Document, limit: number, older: Position | null) {
  const documents = await db.collection("posts").find(before(filter, older), {
    projection: { media: 0 }, sort: order, limit: limit + 1,
  }).toArray();
  const extra = documents.length > limit;
  if (extra) documents.pop();
  const end = documents.at(-1);
  return { documents, cursor: extra && end ? `${end.createdAt}|${end._id}` : null };
}

export async function personalizedPage(db: Db, filter: Document, limit: number, viewer: Viewer, cursor: RankedCursor | null, shared?: ReturnType<typeof preferences>) {
  const posts = db.collection("posts");
  let pending = cursor?.pending ?? [];
  let older = cursor?.older ?? null;
  if (!pending.length) {
    const size = Math.max(RANK_WINDOW, limit);
    const [candidates, model] = await Promise.all([
      posts.find(before(filter, older), {
        projection: { sport: 1, districtId: 1, authorId: 1, createdAt: 1 }, sort: order, limit: size + 1,
      }).toArray(),
      shared ?? preferences(db, viewer),
    ]);
    const extra = candidates.length > size;
    if (extra) candidates.pop();
    const end = candidates.at(-1);
    older = extra && end ? { date: end.createdAt, id: String(end._id) } : null;
    pending = rank(candidates.map(post => ({
      id: String(post._id), sport: post.sport, districtId: post.districtId, authorId: post.authorId, createdAt: post.createdAt,
    })), model).map(post => post.id);
  }
  const documents: WithId<Document>[] = [];
  // Repeat the full visibility check even when resuming a previously ranked page.
  while (pending.length && documents.length < limit) {
    // A resumed cursor can contain many hidden or removed posts. Check a
    // bounded group even when only one slot remains on this page.
    const batch: string[] = pending.splice(0, Math.max(12, limit - documents.length));
    const rows: WithId<Document>[] = await posts.find({ $and: [filter, { _id: { $in: objects(batch) } }] }, { projection: { media: 0 } }).toArray();
    const byId = new Map<string, WithId<Document>>(rows.map(post => [String(post._id), post]));
    for (const [index, id] of batch.entries()) {
      const post = byId.get(id);
      if (post) documents.push(post);
      if (documents.length === limit) {
        pending.unshift(...batch.slice(index + 1));
        break;
      }
    }
  }
  return { documents, cursor: encodeRanked({ older, pending }) };
}

export async function recentTrends(db: Db, filter: Document, shared?: ReturnType<typeof preferences>) {
  const model = await shared;
  const posts = await db.collection<TrendSource>("posts").find({
    ...filter, createdAt: { $gte: new Date(Date.now() - 7 * 86_400_000).toISOString() },
  }, { projection: { sport: 1, title: 1, content: 1, districtId: 1, authorId: 1, createdAt: 1 }, sort: order, limit: 250, maxTimeMS: 1500 }).toArray();
  return trending(posts, model);
}
