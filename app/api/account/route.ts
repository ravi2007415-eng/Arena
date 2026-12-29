import { NextResponse } from "next/server";
import { fail, member } from "@/lib/community";
import { SESSION_COOKIE_NAME, sessionCookieOptions, verifyPassword } from "@/lib/auth-session";
import { eraseAccount } from "@/lib/cleanup";
import { canAccessAdmin } from "@/lib/rbac";

export async function DELETE(request: Request) {
  return member(request, async (db, user) => {
    const body = await request.json().catch(() => null);
    const profiles = db.collection("profiles");
    const profile = await profiles.findOne({ id: user.userId });
    if (!profile || body?.confirm !== "DELETE" || typeof body.password !== "string" ||
        !verifyPassword(body.password, profile.passwordHash ?? "")) return fail("Confirm with your current password.", 403);
    if (canAccessAdmin(user.role) && !await profiles.findOne({ id: { $ne: user.userId },
      role: { $in: ["admin", "super_admin"] }, suspended: { $ne: true }, deleting: { $ne: true } })) {
      return fail("Another active administrator is required.", 409);
    }
    const lock = await profiles.updateOne({ id: user.userId, deleting: { $ne: true }, passwordHash: profile.passwordHash },
      { $set: { deleting: true } });
    if (!lock.modifiedCount) return fail("Deletion already in progress.", 409);
    try {
      await eraseAccount(db, user.userId, [profile.email, profile.phone]);
    } catch (error) {
      await profiles.updateOne({ id: user.userId }, { $unset: { deleting: "" } });
      throw error;
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE_NAME, "", sessionCookieOptions(0));
    return res;
  });
}
