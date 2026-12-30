import { fail, list, member } from "@/lib/community";
import { profilePosts } from "@/lib/profile-posts";

export async function PATCH(request: Request) {
  return member(request, async (db, { userId }) => {
    const body = await request.json().catch(() => null);
    const id = body?.postId;
    if (typeof id !== "string" || !id.trim() || id.length > 128 || typeof body.pin !== "boolean") {
      return fail("Choose a post and pin action.");
    }
    const profiles = db.collection("profiles");
    const owner = { id: userId, deleting: { $ne: true }, suspended: { $ne: true } };
    const profile = await profiles.findOne(owner, { projection: { pinnedPostIds: 1 } });
    if (!profile) return fail("Profile unavailable.", 404);
    const rest = list(profile.pinnedPostIds).slice(0, 3).filter(p => p !== id);
    const pinnedPosts = await profilePosts(db, body.pin ? [id, ...rest] : rest, userId);
    if (body.pin && pinnedPosts[0]?.id !== id) return fail("Published post unavailable.", 404);
    if (pinnedPosts.length > 3) return fail("Unpin a post first.", 409);
    // Compare-and-set so simultaneous edits cannot silently replace another pin.
    const result = await profiles.updateOne({ ...owner, pinnedPostIds: profile.pinnedPostIds ?? { $exists: false } },
      { $set: { pinnedPostIds: pinnedPosts.map(post => post.id) } });
    if (!result.matchedCount) return fail("Pins changed. Refresh and try again.", 409);
    return Response.json({ ok: true, pinnedPosts }, { headers: { "Cache-Control": "private, no-store" } });
  });
}
