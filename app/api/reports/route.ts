import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getMongoDb, MONGO_COLLECTIONS } from "@/lib/mongodb";
import { storageUnavailableResponse } from "@/lib/api-errors";

const recentReports = new Map<string, number[]>();

function isReportRateLimited(key: string): boolean {
  const now = Date.now();
  const list = (recentReports.get(key) ?? []).filter((ts) => now - ts < 60_000);
  if (list.length >= 6) return true;
  list.push(now);
  recentReports.set(key, list);
  return false;
}

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("Reports are temporarily unavailable.");
  try {
    const items = await db
      .collection(MONGO_COLLECTIONS.reports)
      .find({}, { sort: { createdAt: -1 }, limit: 100 })
      .toArray();
    return NextResponse.json({ ok: true, data: items });
  } catch {
    return storageUnavailableResponse("Reports are temporarily unavailable.");
  }
}

export async function POST(request: Request) {
  const ipKey = request.headers.get("x-forwarded-for") ?? "local";
  if (isReportRateLimited(ipKey)) {
    return NextResponse.json(
      { ok: false, error: "Too many reports submitted. Please wait a minute." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    fixtureId?: string;
    targetType?: "fixture" | "organizer";
    reasonEn?: string;
    reasonTa?: string;
    notes?: string;
  } | null;

  if (!body?.fixtureId || !body?.reasonEn) {
    return NextResponse.json(
      { ok: false, error: "Target fixture and reason are required." },
      { status: 400 }
    );
  }

  const id = `REP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const doc = {
    id,
    targetType: body.targetType === "organizer" ? ("organizer" as const) : ("fixture" as const),
    fixtureId: body.fixtureId,
    reason: {
      en: body.reasonEn,
      ta: body.reasonTa ?? body.reasonEn,
    },
    notes: (body.notes ?? "").slice(0, 500),
    status: "open" as const,
    createdAt: new Date().toISOString(),
  };

  const db = await getMongoDb();
  if (!db) return storageUnavailableResponse("The report was not saved.");
  try {
    await db.collection(MONGO_COLLECTIONS.reports).insertOne(doc);
  } catch {
    return storageUnavailableResponse("The report was not saved.");
  }

  return NextResponse.json({ ok: true, id, status: "open" }, { status: 201 });
}
