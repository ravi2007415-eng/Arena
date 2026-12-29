import { audience, fail, member, ok } from "@/lib/community";
import { pushKeys } from "@/lib/push";
import { deliverReminders } from "@/lib/reminders";

export async function GET(request: Request) {
  return member(request, async (db, { userId }) => {
    const { noContact } = await audience(db, userId);
    await deliverReminders(db, userId);
    const [messages, alerts, requests] = await Promise.all([
      db.collection("messages").countDocuments({ recipientId: userId, senderId: { $nin: noContact }, readBy: { $ne: userId } }),
      db.collection("notifications").countDocuments({ userId, actorId: { $nin: noContact }, read: false }),
      db.collection("requests").countDocuments({ targetId: userId }),
    ]);
    return ok({ messages, alerts, requests, key: pushKeys()?.publicKey ?? null });
  });
}

export async function POST(request: Request) {
  return member(request, async (db, { userId }) => {
    const body = await request.json().catch(() => null);
    const endpoint = body?.endpoint;
    if (typeof endpoint !== "string" || endpoint.length > 2048 ||
      !/^https:\/\/(?:fcm\.googleapis\.com|(?:[a-z0-9-]+\.)?push\.services\.mozilla\.com|web\.push\.apple\.com|(?:[a-z0-9-]+\.)?notify\.windows\.com)\//.test(endpoint))
      return fail("Invalid push service.");
    const subs = db.collection("subscriptions");
    if (body.remove) {
      await subs.deleteMany({ endpoint, userId });
      return ok();
    }
    if (!pushKeys()) return fail("Push is not configured.", 503);
    if (![body.keys?.auth, body.keys?.p256dh].every(key => typeof key === "string" && /^[a-zA-Z0-9_-]{16,180}$/.test(key)))
      return fail("Invalid subscription.");
    await subs.updateOne({ endpoint }, { $set: { userId, endpoint, keys: { auth: body.keys.auth, p256dh: body.keys.p256dh },
      locale: body.locale === "ta" ? "ta" : "en" } }, { upsert: true });
    return ok();
  });
}
