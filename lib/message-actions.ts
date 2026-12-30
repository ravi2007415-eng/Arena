export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"] as const;
type Reaction = typeof REACTIONS[number];

export type ThreadAction =
  | { action: "typing" }
  | { action: "pin" | "mute"; value: boolean }
  | { action: "edit"; messageId: string; text: string }
  | { action: "unsend"; messageId: string }
  | { action: "react"; messageId: string; reaction: Reaction | null };

export function isMessageId(id: unknown): id is string {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
}

function isReaction(value: unknown): value is Reaction {
  return REACTIONS.some(emoji => emoji === value);
}

export function parseThreadAction(input: unknown): ThreadAction | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { action, messageId, text, value, reaction } = input as Record<string, unknown>;
  const count = Object.keys(input).length;
  if (!count || (count === 1 && action === "typing")) return { action: "typing" };
  if ((action === "pin" || action === "mute") && count === 2 && typeof value === "boolean")
    return { action, value };
  if (!isMessageId(messageId)) return null;
  if (action === "unsend" && count === 2) return { action, messageId };
  if (action === "react" && count === 3 && (reaction === null || isReaction(reaction)))
    return { action, messageId, reaction };
  if (action === "edit" && count === 3 && typeof text === "string" && text.trim() && text.trim().length <= 1000)
    return { action, messageId, text: text.trim() };
  return null;
}

export function literalSearch(value: unknown) {
  if (typeof value !== "string" || !value.trim() || value.length > 100 || value.includes("\0")) return null;
  return new RegExp(value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

type Row = Record<string, unknown>;

export function messagePreview(row: Row) {
  if (row.unsent) return "";
  return String(row.text || (row.mediaUrl ? "📎" : row.postId ? "↗" : "")).slice(0, 120);
}

// Quotes are resolved from the current thread at read time. Do not persist a
// second copy of private text, media URLs or shared post metadata in replies.
export function toMessage(row: Row, viewerId: string, parent?: Row) {
  const base = {
    id: String(row.id ?? row._id ?? ""),
    conversationId: String(row.conversationId ?? ""),
    senderId: String(row.senderId ?? ""),
    senderName: String(row.senderName ?? "Arena user"),
    senderInitials: String(row.senderInitials ?? "AR"),
    createdAt: String(row.createdAt ?? ""),
  };
  if (row.unsent) return { ...base, text: "", unsent: true, reactions: [] };
  const mine = viewerId === base.senderId;
  const reactions = [
    ...Object.entries(row.groupReactions ?? {}).map(([id,reaction])=>({mine:id===viewerId,reaction})),
    { mine, reaction: row.senderReaction },
    { mine: !mine, reaction: row.recipientReaction },
  ].filter(item => isReaction(item.reaction));
  const replyTo = parent && !parent.unsent && parent.id === row.replyToId && parent.conversationId === row.conversationId
    ? { id: parent.id, senderName: parent.senderName, text: messagePreview(parent) }
    : null;
  return {
    ...base,
    text: String(row.text ?? ""),
    mediaUrl: row.mediaUrl ? `/api/files/message/${encodeURIComponent(base.id)}` : "",
    video: row.video === true,
    voice: row.voice === true,
    postId: typeof row.postId === "string" ? row.postId : "",
    read: Array.isArray(row.readBy) && row.readBy.some(id => id !== row.senderId),
    editedAt: row.editedAt,
    replyToId: row.replyToId,
    replyTo,
    reactions,
  };
}
