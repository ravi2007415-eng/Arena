import { ObjectId } from "mongodb";

export function postIdFilter(postId: string) {
  return ObjectId.isValid(postId)
    ? { $or: [{ id: postId }, { _id: new ObjectId(postId) }] }
    : { id: postId };
}
