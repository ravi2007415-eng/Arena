import { fail, member, ok, visiblePost } from "@/lib/community";

export async function POST(request: Request) {
  return member(request, async (db, { userId }) => {
    const body = await request.json().catch(() => null);
    const id = body?.postId;
    if (typeof id !== "string" || !id.trim() || id.length > 128 || !["hide", "undo"].includes(body.action)) {
      return fail("A post ID and hide or undo action are required.");
    }
    const profiles = db.collection<{ id: string; hiddenPostIds: string[] }>("profiles");
    if (body.action === "undo") {
      // Removing a preference is safe even after the original post becomes private.
      await profiles.updateOne({ id: userId }, { $pull: { hiddenPostIds: id } });
      return ok({ postId: id, hidden: false });
    }
    const post = await visiblePost(db, id, userId);
    if (!post) return fail("Post not found.", 404);
    const postId = String(post.id ?? post._id);
    await profiles.updateOne({ id: userId, hiddenPostIds: { $ne: postId } },
      { $push: { hiddenPostIds: { $each: [postId], $slice: -500 } } });
    return ok({ postId, hidden: true });
  });
}
