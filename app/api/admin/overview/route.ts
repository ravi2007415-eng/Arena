import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { storageUnavailableResponse } from "@/lib/api-errors";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Admin data is temporarily unavailable.");

  try {
    const posts = db.collection(MONGO_COLLECTIONS.posts);
    const profiles = db.collection(MONGO_COLLECTIONS.profiles);
    const reports = db.collection(MONGO_COLLECTIONS.reports);

    const [users, totalPosts, pendingPosts, openReports] = await Promise.all([
      profiles.countDocuments(),
      posts.countDocuments(),
      posts.countDocuments({ approved: false, status: { $ne: "rejected" } }),
      reports.countDocuments({ status: "open" }),
    ]);

    const [pendingDocs, reportDocs, userDocs] = await Promise.all([
      posts
        .find({ approved: false, status: { $ne: "rejected" } }, { projection: { media: 0 }, sort: { createdAt: -1 }, limit: 50 })
        .toArray(),
      reports.find({}, { sort: { createdAt: -1 }, limit: 50 }).toArray(),
      profiles.find({}, { sort: { createdAt: -1 }, limit: 50 }).toArray(),
    ]);

    return NextResponse.json({
      ok: true,
      stats: { users, posts: totalPosts, pendingPosts, openReports },
      pendingPosts: pendingDocs.map((doc) => ({ ...doc, id: String(doc.id ?? doc._id) })),
      reports: reportDocs.map((doc) => ({ ...doc, id: String(doc.id ?? doc._id) })),
      users: userDocs.map((doc) => ({
        id: String(doc.id ?? doc._id),
        displayName: String(doc.displayName ?? ""),
        email: String(doc.email ?? ""),
        role: String(doc.role ?? "viewer"),
        suspended: doc.suspended === true,
        createdAt: String(doc.createdAt ?? ""),
      })),
    });
  } catch {
    return storageUnavailableResponse("Admin data is temporarily unavailable.");
  }
}
