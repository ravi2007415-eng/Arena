import { NextResponse } from "next/server";
import { canAccessAdmin, hasPermission } from "@/lib/rbac";
import { getArenaStore } from "@/lib/server-arena-store";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const { id } = await context.params;
  const store = getArenaStore();
  const fixture = store.fixtures.find((f) => f.id === id);
  if (!fixture) {
    return NextResponse.json({ ok: false, error: "Fixture not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data: fixture });
}

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  const roleHeader = request.headers.get("x-arena-role") ?? "viewer";
  if (!hasPermission(roleHeader as "viewer" | "organizer" | "admin", "manage:tournaments")) {
    return NextResponse.json(
      { ok: false, error: "Organizer or Admin role required." },
      { status: 403 }
    );
  }

  const store = getArenaStore();
  const idx = store.fixtures.findIndex((f) => f.id === id);
  if (idx === -1) {
    return NextResponse.json({ ok: false, error: "Fixture not found." }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const existing = store.fixtures[idx];

  const isAdmin = canAccessAdmin(roleHeader as "admin");
  const nextApproved =
    typeof body.approved === "boolean" && isAdmin ? body.approved : existing.approved;
  const nextStatus =
    typeof body.status === "string"
      ? (body.status as typeof existing.status)
      : existing.status;

  store.fixtures[idx] = {
    ...existing,
    approved: nextApproved,
    status: nextStatus,
  };

  return NextResponse.json({ ok: true, data: store.fixtures[idx] });
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  const roleHeader = request.headers.get("x-arena-role") ?? "viewer";
  if (!canAccessAdmin(roleHeader as "admin")) {
    return NextResponse.json(
      { ok: false, error: "Admin role required to delete fixtures." },
      { status: 403 }
    );
  }

  const store = getArenaStore();
  const prevLen = store.fixtures.length;
  store.fixtures = store.fixtures.filter((f) => f.id !== id);
  if (store.fixtures.length === prevLen) {
    return NextResponse.json({ ok: false, error: "Fixture not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, data: { deleted: id } });
}
