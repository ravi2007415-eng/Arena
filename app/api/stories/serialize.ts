import { pollResults, storyExtras, type ExtendedStory } from "@/lib/story-features";
import { spam } from "@/lib/community";

export function toStory(doc: Record<string, unknown>, archive = false): ExtendedStory {
  const id = String(doc.id ?? doc._id ?? "");
  const extras = storyExtras(doc, spam);
  const mediaUrl = doc.mediaUrl ? String(doc.mediaUrl) : undefined;
  return {
    id,
    authorId: String(doc.authorId ?? ""),
    authorName: String(doc.authorName ?? "Arena user"),
    authorInitials: String(doc.authorInitials ?? "AR"),
    text: doc.text ? String(doc.text) : undefined,
    mediaUrl: archive && mediaUrl === `/api/files/story/${id}` ? `/api/stories/${encodeURIComponent(id)}/archive` : mediaUrl,
    createdAt: String(doc.createdAt ?? ""),
    expiresAt: String(doc.expiresAt ?? ""),
    video: doc.video === true,
    highlight: doc.highlight === true,
    style: extras?.style,
    question: extras?.question,
    poll: extras?.poll && pollResults(extras.poll, []),
  };
}
