import { ObjectId } from "mongodb";

export function postIdFilter(postId: string) {
  return ObjectId.isValid(postId)
    ? { $or: [{ id: postId }, { _id: new ObjectId(postId) }] }
    : { id: postId };
}

// Build at query time. ISO UTC strings sort chronologically and old posts
// without a schedule stay visible. Leave $or available for search and IDs.
export function publishedPostFilter(postId?: string) {
  return {
    ...(postId !== undefined && postIdFilter(postId)),
    approved: true, isDraft: { $ne: true }, archived: { $ne: true },
    publishAt: { $not: { $gt: new Date().toISOString() } },
  };
}
