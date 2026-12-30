import type { Db, Document } from "mongodb";
import { audience } from "./community";
import { createNotification, type NotificationInput } from "./notifications";
import { publishedPostFilter } from "./post-id";

type Actor = Pick<NotificationInput, "actorId" | "actorName" | "actorInitials">;

// An alert contains the title, so delivery requires access to the published post
// as well as permission for the commenter/author to contact the recipient.
export async function notifyMentions(db: Db, postId: string, content: string, actor: Actor) {
  const handles = [...new Set(Array.from(content.matchAll(/(?:^|\s)@([a-z0-9_]{3,24})(?![a-z0-9_])/gi),
    match => match[1].toLowerCase()))].slice(0, 5);
  if (!handles.length) return;
  try {
    const post = await db.collection("posts").findOne(publishedPostFilter(postId),
      { projection: { authorId: 1, title: 1 } });
    if (!post) return;
    const people = await db.collection("profiles").find({
      username: { $in: handles }, id: { $nin: [actor.actorId, post.authorId] },
      suspended: { $ne: true }, deleting: { $ne: true },
    }, { projection: { id: 1 }, limit: 5 }).toArray();
    await Promise.all(people.map(async ({ id }) => {
      const access = await audience(db, id);
      if (access.hidden.includes(post.authorId) || access.noContact.includes(actor.actorId)) return;
      await createNotification(db, {
        ...actor, userId: id, type: "mention", postId, postTitle: String(post.title?.en ?? ""),
      });
    }));
  } catch {
    // The write already succeeded. Retrying the post or comment would duplicate it.
  }
}

export function notifyCaptionMentions(db: Db, post: Document) {
  return notifyMentions(db, String(post.id ?? post._id), `${post.content?.en ?? ""}\n${post.content?.ta ?? ""}`, {
    actorId: post.authorId, actorName: post.authorName?.en ?? "Arena", actorInitials: post.authorInitials ?? "AR",
  });
}

// Publication itself is time-filtered. Claim deferred alerts once, even when
// moderation, an activity refresh and the reminder job arrive together.
export async function deliverScheduledMentions(db: Db, id?: string) {
  const posts = db.collection("posts");
  const filter = { ...publishedPostFilter(id), mentionsDue: true };
  const due = await posts.find(filter, { projection: { _id: 1 }, limit: 10 }).toArray();
  await Promise.all(due.map(async ({ _id }) => {
    const post = await posts.findOneAndUpdate({ ...filter, _id }, { $unset: { mentionsDue: "" } },
      { projection: { id: 1, content: 1, authorId: 1, authorName: 1, authorInitials: 1 } });
    if (post) await notifyCaptionMentions(db, post);
  }));
}
