import type { Db, Document } from "mongodb";
import type { SessionPayload } from "@/lib/auth-session";
import { audience } from "@/lib/community";
import { createNotification } from "@/lib/notifications";

type Alert = "registration" | "team" | "live" | "result";

// Recheck contact and visibility when publishing, since a subscriber can lose access.
export async function notify(db: Db, actor: SessionPayload, type: Alert, subject: Document, target?: string) {
  try {
    const access = await audience(db, actor.userId);
    const candidates: string[] = target ? [target] : await db.collection("reminders")
      .distinct("userId", { postId: subject.id, watch: true });
    let recipients = candidates.filter(id => id !== actor.userId && !access.noContact.includes(id));
    if (!recipients.length) return;
    if (!target && await db.collection("profiles").findOne({ id: actor.userId, private: true })) {
      recipients = await db.collection("follows").distinct("followerId", {
        followerId: { $in: recipients }, targetId: actor.userId,
      });
    }
    for (let i = 0; i < recipients.length; i += 10) {
      await Promise.all(recipients.slice(i, i + 10).map(userId => createNotification(db, {
        userId, type, actorId: actor.userId, actorName: actor.displayName,
        actorInitials: actor.displayName.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join("").toUpperCase() || "AR",
        ...(type === "team" ? { postTitle: subject.name } :
          { postId: String(subject.id ?? subject._id), postTitle: subject.title?.en }),
      })));
    }
  } catch {
    // A failed notification must not cause retries of a completed registration or score.
  }
}
