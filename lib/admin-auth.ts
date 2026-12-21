import { NextResponse } from "next/server";
import { getSessionUser } from "./auth-session";
import { canAccessAdmin } from "./rbac";

export async function requireAdmin(request?: Request) {
  const session = await getSessionUser(request);
  if (!session || !canAccessAdmin(session.role)) {
    return {
      ok: false as const,
      response: NextResponse.json({ ok: false, error: "Administrator access required." }, { status: 403 }),
    };
  }
  return { ok: true as const, session };
}
