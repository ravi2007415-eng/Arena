import { NextResponse } from "next/server";
import { getArenaStore } from "@/lib/server-arena-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sport = searchParams.get("sport");
  const district = searchParams.get("district");
  const store = getArenaStore();

  const data = store.teams.filter((t) => {
    if (sport && sport !== "all" && t.sport !== sport) return false;
    if (district && district !== "all" && t.districtId !== district) return false;
    return true;
  });

  return NextResponse.json({ ok: true, data });
}
