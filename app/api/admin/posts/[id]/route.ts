import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { postIdFilter } from "@/lib/post-id";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;
  const { id } = await params;

  const body = (await request.json().catch(() => null)) as { action?: "approve" | "reject" } | null;
  if (body?.action !== "approve" && body?.action !== "reject") {
    return NextResponse.json({ ok: false, error: "Action must be approve or reject." }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The post was not updated.");

  try {
    const result = await db.collection(MONGO_COLLECTIONS.posts).updateOne({ ...postIdFilter(id), isDraft: { $ne: true }, archived: { $ne: true } }, {
      $set: {
        approved: body.action === "approve",
        status: body.action === "approve" ? "approved" : "rejected",
        reviewedAt: new Date().toISOString(),
        reviewedBy: guard.session.userId,
      },
    });
    if (result.matchedCount === 0) {
      return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, approved: body.action === "approve" });
  } catch {
    return storageUnavailableResponse("The post was not updated.");
  }
}
