import { NextResponse } from "next/server";
import { isValidUuid, requireAdmin } from "@/lib/admin-auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      { error: "Invalid deletion request id." },
      { status: 400 }
    );
  }

  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  return NextResponse.json(
    { error: "Waiting for MongoDB driver setup." },
    { status: 503 }
  );
}
