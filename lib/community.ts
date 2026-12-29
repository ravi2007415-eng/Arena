import type { Db, Document } from "mongodb";
import { getSessionUser, type SessionPayload } from "./auth-session";
import { getMongoDb } from "./mongodb";
import { storageUnavailableResponse } from "./api-errors";
import { publishedPostFilter } from "./post-id";

export const fail = (error: string, status = 400) => Response.json({ ok: false, error }, { status });
export const ok = (data: object = {}) => Response.json({ ok: true, ...data });
export const text = (value: unknown, max = 100) => typeof value === "string" ? value.trim().slice(0, max) : "";
export const list = (values: unknown): string[] => Array.isArray(values) ? values.filter(v => typeof v === "string") : [];
export const spam = (s: string) => /(.)\1{24}/u.test(s) || (s.match(/https?:\/\//gi)?.length ?? 0) > 4;

export async function member(request: Request, action: (db: Db, user: SessionPayload) => Promise<Response>) {
  try {
    const session = await getSessionUser(request);
    if (!session) return fail("Sign in first.", 401);
    const db = await getMongoDb();
    return db ? await action(db, session) : storageUnavailableResponse();
  } catch {
    return storageUnavailableResponse();
  }
}

// Block applies both ways. Restrict prevents contact but leaves public posts visible.
export async function audience(db: Db, userId?: string) {
  const [me, hidden, following] = await Promise.all([
    userId ? db.collection("profiles").findOne({ id: userId }, { projection: { blocked: 1, restricted: 1 } }) : null,
    db.collection("profiles").find({ $or: [
      { private: true }, { suspended: true }, { deleting: true },
      ...(userId ? [{ blocked: userId }, { restricted: userId }] : []),
    ] }, { projection: { id: 1, private: 1, blocked: 1, restricted: 1, suspended: 1, deleting: 1 } }).toArray(),
    userId ? db.collection("follows").distinct("targetId", { followerId: userId }) : [],
  ]);
  const blocked = new Set(list(me?.blocked));
  const restricted = new Set(list(me?.restricted));
  const hiddenAuthors = new Set<string>();
  const accepted = new Set(list(following));
  for (const p of hidden) {
    if (p.id === userId) continue;
    if (p.suspended || p.deleting || (userId && list(p.blocked).includes(userId))) blocked.add(p.id);
    if (userId && list(p.restricted).includes(userId)) restricted.add(p.id);
    if (p.private && !accepted.has(p.id)) hiddenAuthors.add(p.id);
  }
  return {
    blocked: [...blocked], restricted: [...restricted], following: [...accepted],
    hidden: [...new Set([...blocked, ...hiddenAuthors])],
    noContact: [...new Set([...blocked, ...restricted])],
  };
}

export function person(p: Document) {
  return { id: String(p.id ?? p._id), displayName: String(p.displayName ?? ""), username: p.username as string | undefined,
    avatarUrl: p.avatarUrl as string | undefined, verified: p.verified === true, private: p.private === true };
}
export const personFields = { id: 1, username: 1, displayName: 1, avatarUrl: 1, verified: 1, private: 1 };
export async function visiblePost(db: Db, id: string, userId?: string, interact = false) {
  const access = await audience(db, userId);
  return db.collection("posts").findOne({
    ...publishedPostFilter(id), authorId: { $nin: interact ? [...access.hidden, ...access.restricted] : access.hidden },
  }, { projection: { media: 0 } });
}
