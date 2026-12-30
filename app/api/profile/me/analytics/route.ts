import { audience, fail, member } from "@/lib/community";
import { creatorReport, reportOptions } from "@/lib/creator-analytics";

export async function GET(request: Request) {
  return member(request, async (db, { userId }) => {
    const options = reportOptions(new URL(request.url).searchParams);
    if (!options) return fail("Invalid analytics period, order or page.");
    const { blocked } = await audience(db, userId);
    const report = await creatorReport(db, userId, blocked, options);
    return Response.json({ ok: true, ...report }, { headers: { "Cache-Control": "private, no-store" } });
  });
}
