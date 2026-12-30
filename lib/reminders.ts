import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import { visiblePost } from "./community";
import { sendPush } from "./push";
import { deliverScheduledMentions } from "./mentions";

export async function deliverReminders(db: Db, userId?: string) {
  await deliverScheduledMentions(db).catch(() => undefined);
  const now = Date.now();
  const queue = db.collection("reminders");
  const due = await queue.find({ ...(userId ? { userId } : {}), sent: false, due: { $lte: now }, start: { $gt: now } }, { limit: 100 }).toArray();
  for (const item of due) {
    const post = await visiblePost(db, item.postId, item.userId);
    if (!post || post.result || post.live) {
      // The match was cancelled, finished early or is no longer visible: stop retrying it.
      await queue.updateOne({ _id: item._id, sent: false }, { $set: { sent: true } });
      continue;
    }
    if (!(await queue.updateOne({ _id: item._id, sent: false, start: item.start }, { $set: { sent: true } })).modifiedCount) continue;
    await db.collection("notifications").insertOne({ id: randomUUID(), userId: item.userId, type: "reminder",
      actorId: post.authorId, actorName: post.authorName.en, actorInitials: post.authorInitials,
      postId: post.id, postTitle: post.title.en, read: false, createdAt: new Date().toISOString() });
    await sendPush(db, item.userId, "notifications");
  }
}
