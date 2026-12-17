import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  return NextResponse.json({
    tournaments: [],
    reports: [],
    deletionRequests: [],
    databaseProvider: "mongodb",
  });
}
