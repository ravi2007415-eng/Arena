import type { Db } from "mongodb";
import { list } from "./community";

export async function erasePosts(db: Db, ids: string[]) {
  if (!ids.length) return;
  const postId = { $in: ids };
  await Promise.all([
    ...["likes", "comments", "notifications", "entries", "reminders", "views","testOrders","scoreLines","commentary"].map(name =>
      db.collection(name).deleteMany({ postId })),
    db.collection<{_id:string}>("mediaRooms").deleteMany({_id:{$in:ids.map(id=>`match:${id}`)}}),
    db.collection("saved_items").deleteMany({ itemId: postId }),
    db.collection("reports").deleteMany({ fixtureId: postId }),
    db.collection("messages").deleteMany({ postId }),
    db.collection<{ pinnedPostIds: string[]; hiddenPostIds: string[] }>("profiles").updateMany(
      { $or: [{ pinnedPostIds: postId }, { hiddenPostIds: postId }] },
      { $pull: { pinnedPostIds: postId, hiddenPostIds: postId } }),
  ]);
  await db.collection("posts").deleteMany({ id: postId });
}

// Keep the profile until cleanup has finished so a failed operation can be retried.
export async function eraseAccount(db: Db, id: string, contacts: string[]) {
  const posts = await db.collection("posts").distinct("id", { authorId: id });
  const threads = await db.collection("conversations").distinct("id", { participantIds: id, groupName:{$exists:false} });
  const groups = await db.collection("conversations").distinct("id", { participantIds: id, groupName:{$exists:true} });
  const likes = await db.collection("likes").distinct("postId", { userId: id });
  const teams = await db.collection("teams").distinct("id", { ownerId: id });
  const pair = { $or: [{ targetId: id }, { followerId: id }] };
  await erasePosts(db, posts);
  await db.collection("messages").updateMany({conversationId:{$in:groups}},[
    {$set:{recipientId:{$setDifference:[{$ifNull:["$recipientId",[]]},[id]]},readBy:{$setDifference:[{$ifNull:["$readBy",[]]},[id]]}}},
    {$unset:`groupReactions.${id}`},
  ]);
  await db.collection("conversations").updateMany({id:{$in:groups}},[
    {$set:{participantIds:{$setDifference:["$participantIds",[id]]},participants:{$filter:{input:"$participants",cond:{$ne:["$$this.id",id]}}},
      pinnedBy:{$setDifference:[{$ifNull:["$pinnedBy",[]]},[id]]},mutedBy:{$setDifference:[{$ifNull:["$mutedBy",[]]},[id]]}}},
  ]);
  await db.collection("conversations").updateMany({creatorId:id},{$unset:{creatorId:""}});
  await db.collection("conversations").updateMany({typingBy:id},{$unset:{typingBy:"",typingUntil:""}});
  await Promise.all([
    ...["follows", "requests"].map(name => db.collection(name).deleteMany(pair)),
    ...["saved_items", "likes", "reminders", "views", "subscriptions"].map(name => db.collection(name).deleteMany({ userId: id })),
    db.collection("comments").deleteMany({ authorId: id }),
    db.collection<{ likedBy: string[] }>("comments").updateMany({ likedBy: id }, { $pull: { likedBy: id } }),
    db.collection("stories").deleteMany({ authorId: id }),
    db.collection("scoreLines").deleteMany({playerId:id}),
    db.collection("testOrders").deleteMany({$or:[{userId:id},{teamId:{$in:teams}}]}),
    db.collection("groundSlots").deleteMany({ownerId:id}),
    db.collection("groundSlots").updateMany({bookedBy:id,ownerId:{$ne:id}},{$unset:{bookedBy:""}}),
    db.collection("mediaRooms").deleteMany({$or:[{host:id},{"guests.id":id}]}),
    db.collection("storyVotes").deleteMany({ $or: [{ userId: id }, { authorId: id }] }),
    db.collection<{ viewers: string[] }>("stories").updateMany({ viewers: id }, { $pull: { viewers: id } }),
    db.collection("notifications").deleteMany({ $or: [{ userId: id }, { actorId: id }] }),
    db.collection("messages").deleteMany({ $or: [{ conversationId: { $in: threads } }, { senderId: id }] }),
    db.collection("entries").deleteMany({ $or: [{ userId: id }, { teamId: { $in: teams } }] }),
    db.collection("reports").deleteMany({ $or: [{ reporterId: id }, { fixtureId: id }] }),
    db.collection("contact_messages").deleteMany({ userId: id }),
    db.collection("deletion_requests").deleteMany({ identifier: { $in: contacts.filter(Boolean) } }),
    db.collection<{ blocked: string[]; restricted: string[] }>("profiles").updateMany({ $or: [{ blocked: id }, { restricted: id }] },
      { $pull: { blocked: { $in: [id] }, restricted: { $in: [id] } } }),
    db.collection<{ members: string[]; requests: string[];invitations:string[] }>("teams").updateMany({}, { $pull: { members: id, requests: id,invitations:id } }),
    db.collection("posts").updateMany({ reviewedBy: id }, { $unset: { reviewedBy: "" } }),
    db.collection("reports").updateMany({ resolvedBy: id }, { $unset: { resolvedBy: "" } }),
  ]);
  await db.collection("teams").deleteMany({ ownerId: id });
  await db.collection("conversations").deleteMany({ participantIds: id });
  for (const postId of list(likes)) {
    const supportCount = await db.collection("likes").countDocuments({ postId });
    await db.collection("posts").updateOne({ id: postId }, { $set: { supportCount } });
  }
  await db.collection("profiles").deleteOne({ id, deleting: true });
}
