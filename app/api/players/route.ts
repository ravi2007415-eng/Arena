import { NextResponse } from "next/server";
import { getArenaStore } from "@/lib/server-arena-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sport = searchParams.get("sport") ?? "all";
  const district = searchParams.get("district") ?? "all";
  const store = getArenaStore();

  const data = store.players.filter((pl) => {
    if (sport !== "all" && pl.sport !== sport) return false;
    if (district !== "all" && pl.districtId !== district) return false;
    return true;
  });

  return NextResponse.json({ ok: true, data });
}
