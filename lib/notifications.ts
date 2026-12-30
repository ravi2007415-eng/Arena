import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import { MONGO_COLLECTIONS } from "./mongodb";
import { normalizeSettings } from "./settings";
import { sendPush } from "./push";

export type NotificationType = "like" | "comment" | "follow" | "mention" | "registration" | "team" | "result" | "live";

export interface NotificationInput {
  userId: string;
  actorId: string;
  actorName: string;
  actorInitials: string;
  type: NotificationType;
  postId?: string;
  postTitle?: string;
}

// Notifications are best-effort: a failure must never break the main action.
export async function createNotification(db: Db, input: NotificationInput): Promise<void> {
  if (!input.userId || input.userId === input.actorId) return;
  try {
    const profile = await db
      .collection(MONGO_COLLECTIONS.profiles)
      .findOne({ id: input.userId }, { projection: { settings: 1 } });
    const settings = normalizeSettings(profile?.settings);
    const allowed =
      input.type === "like"
        ? settings.notifyLikes
        : input.type === "comment"
          ? settings.notifyComments
          : input.type === "follow" ? settings.notifyFollows
          : input.type === "mention" ? settings.notifyMentions : settings.notifySports;
    if (!allowed) return;

    await db.collection(MONGO_COLLECTIONS.notifications).insertOne({
      id: randomUUID(),
      userId: input.userId,
      actorId: input.actorId,
      actorName: input.actorName,
      actorInitials: input.actorInitials,
      type: input.type,
      postId: input.postId ?? null,
      postTitle: input.postTitle ?? null,
      read: false,
      createdAt: new Date().toISOString(),
    });
    await sendPush(db, input.userId, "notifications");
  } catch {
    // Ignore notification failures.
  }
}
