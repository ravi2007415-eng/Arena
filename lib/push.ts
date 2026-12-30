import type { Db } from "mongodb";
import { sendNotification, WebPushError } from "web-push";

export function pushKeys() {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}
export async function sendPush(db: Db, userId: string, page: "messages" | "notifications", conversation?: string) {
  const vapidDetails = pushKeys();
  if (!vapidDetails) return;
  try {
    const subs = db.collection("subscriptions");
    const docs = await subs.find({ userId }, { limit: 10 }).toArray();
    await Promise.allSettled(docs.map(async sub => {
      try {
        await sendNotification({ endpoint: sub.endpoint, keys: sub.keys },
          JSON.stringify({ page, locale: sub.locale, conversation }), { vapidDetails, timeout: 3000, TTL: 3600 });
      } catch (error) {
        if (error instanceof WebPushError && [404,410].includes(error.statusCode)) await subs.deleteOne({ _id: sub._id });
      }
    }));
  } catch { /* Delivery failure must not undo the underlying event. */ }
}
