import { NextResponse } from "next/server";
import { getArenaStore } from "@/lib/server-arena-store";
import { SPORT_IDS, SPORT_THEMES } from "@/lib/sport-themes";

export async function GET() {
  const store = getArenaStore();
  const items = SPORT_IDS.map((id) => ({
    ...SPORT_THEMES[id],
    fixtureCount: store.fixtures.filter((f) => f.sport === id && f.approved).length,
    liveCount: store.fixtures.filter((f) => f.sport === id && f.status === "live").length,
  }));
  return NextResponse.json({ ok: true, data: items });
}
