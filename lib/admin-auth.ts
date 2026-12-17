import { NextResponse } from "next/server";
import { getSessionUser } from "./auth-session";
import { canAccessAdmin } from "./rbac";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export type AdminGuardResult =
  | {
      ok: true;
      userId: string;
      email: string;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireAdmin(request?: Request): Promise<AdminGuardResult> {
  const adminToken = request?.headers.get("x-arena-admin-token")?.trim();
  const configuredSecret = process.env.ARENA_ADMIN_SECRET?.trim();

  if (configuredSecret && adminToken && adminToken === configuredSecret) {
    return {
      ok: true,
      userId: "admin-token",
      email: "admin@arena.local",
    };
  }

  const session = await getSessionUser(request);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Please sign in as an administrator." },
        { status: 401 }
      ),
    };
  }

  if (!canAccessAdmin(session.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Administrator permission required." },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    userId: session.userId,
    email: session.email,
  };
}
