import { fail, ok } from "@/lib/community";
import { deliverReminders } from "@/lib/reminders";
import { getMongoDb } from "@/lib/mongodb";
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return fail("Unauthorized.",401);
  const db = await getMongoDb();
  if (!db) return fail("Unavailable.",503);
  await deliverReminders(db);
  return ok();
}
