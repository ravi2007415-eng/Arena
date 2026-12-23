import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;
  const { id } = await params;

  const body = (await request.json().catch(() => null)) as { status?: "resolved" | "dismissed" } | null;
  if (body?.status !== "resolved" && body?.status !== "dismissed") {
    return NextResponse.json({ ok: false, error: "Status must be resolved or dismissed." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The report was not updated.");

  try {
    const result = await db.collection(MONGO_COLLECTIONS.reports).updateOne(
      { id },
      { $set: { status: body.status, resolvedAt: new Date().toISOString(), resolvedBy: guard.session.userId } }
    );
    if (result.matchedCount === 0) {
      return NextResponse.json({ ok: false, error: "Report not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, status: body.status });
  } catch {
    return storageUnavailableResponse("The report was not updated.");
  }
}
