import { audience, fail, member, ok, spam } from "@/lib/community";
import { collectionName } from "@/lib/player-profile";
import { profilePosts } from "@/lib/profile-posts";

const pageSize = 60;

export async function GET(request: Request) {
  return member(request, async (db, { userId }) => {
    const params = new URL(request.url).searchParams;
    const name = collectionName(params.get("collection") ?? "");
    const page = Number(params.get("page") ?? 1);
    if (name === null || !Number.isInteger(page) || page < 1 || page > 10000) return fail("Invalid collection or page.");
    const saved = db.collection("saved_items");
    const [access, names, items] = await Promise.all([
      audience(db, userId),
      saved.distinct("collectionName", { userId }),
      saved.find({ userId, ...(name ? { collectionName: name } : {}) }, {
        projection: { itemId: 1, collectionName: 1, _id: 0 }, sort: { updatedAt: -1, _id: -1 },
        skip: (page - 1) * pageSize, limit: pageSize + 1,
      }).toArray(),
    ]);
    const byId = new Map(items.slice(0, pageSize).map(item => [String(item.itemId), collectionName(item.collectionName) ?? ""]));
    const posts = await profilePosts(db, [...byId.keys()], { $nin: access.hidden });
    return Response.json({
      ok: true, collections: names.filter(name => !!collectionName(name)).sort(), more: items.length > pageSize,
      data: posts.map(post => ({ ...post, collectionName: byId.get(post.id) })),
    }, { headers: { "Cache-Control": "private, no-store" } });
  });
}

export async function PATCH(request: Request) {
  return member(request, async (db, { userId }) => {
    const body = await request.json().catch(() => null);
    const itemId = body?.itemId;
    const name = collectionName(body?.collectionName);
    if (typeof itemId !== "string" || !itemId.trim() || itemId.length > 128 || name === null || spam(name)) {
      return fail("Choose a saved post and a collection name of up to 40 characters.");
    }
    const post = await profilePosts(db, [itemId], { $nin: (await audience(db, userId)).hidden });
    if (!post.length) return fail("Post unavailable.", 404);
    const result = await db.collection("saved_items").updateOne({ userId, itemId },
      name ? { $set: { collectionName: name } } : { $unset: { collectionName: "" } });
    if (!result.matchedCount) return fail("Saved post unavailable.", 404);
    return ok({ collectionName: name });
  });
}
