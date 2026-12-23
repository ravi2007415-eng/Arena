import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "./auth-session";
import { canAccessAdmin } from "./rbac";
import { storageUnavailableResponse } from "./api-errors";

export async function requireAdmin(request?: Request) {
  let session;
  try {
    session = await getSessionUser(request);
  } catch (error) {
    if (error instanceof SessionStorageUnavailableError) {
      return { ok: false as const, response: storageUnavailableResponse("Account storage is temporarily unavailable.") };
    }
    return { ok: false as const, response: storageUnavailableResponse() };
  }
  if (!session || !canAccessAdmin(session.role)) {
    return {
      ok: false as const,
      response: NextResponse.json({ ok: false, error: "Administrator access required." }, { status: 403 }),
    };
  }
  return { ok: true as const, session };
}
