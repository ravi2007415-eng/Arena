import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/rbac";
import { getArenaStore } from "@/lib/server-arena-store";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const roleHeader = request.headers.get("x-arena-role") ?? "viewer";
  if (!hasPermission(roleHeader as "viewer" | "referee" | "admin", "score:live")) {
    return NextResponse.json(
      { ok: false, error: "Referee, Organizer, or Admin role required to update live scores." },
      { status: 403 }
    );
  }

  const store = getArenaStore();
  const fixture = store.fixtures.find((f) => f.id === id);
  if (!fixture) {
    return NextResponse.json({ ok: false, error: "Fixture not found." }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    homeDelta?: number;
    awayDelta?: number;
    labelEn?: string;
    labelTa?: string;
    side?: "home" | "away" | "neutral";
  };

  fixture.status = "live";
  fixture.liveScore.homeScore += Number(body.homeDelta ?? 0);
  fixture.liveScore.awayScore += Number(body.awayDelta ?? 0);
  fixture.liveScore.lastUpdated = new Date().toISOString();

  if (body.labelEn) {
    fixture.events.unshift({
      id: `ev-${Date.now()}`,
      minuteOrStage: fixture.liveScore.periodLabel.en,
      type: "point",
      teamSide: body.side ?? "home",
      title: { en: body.labelEn, ta: body.labelTa ?? body.labelEn },
      description: { en: "Live official update", ta: "நேரலை அதிகாரி புதுப்பிப்பு" },
      timestamp: new Date().toISOString(),
    });
  }

  return NextResponse.json({ ok: true, data: fixture });
}
