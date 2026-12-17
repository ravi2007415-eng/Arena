import { NextResponse } from "next/server";
import { getArenaStore } from "@/lib/server-arena-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const district = searchParams.get("district");
  const store = getArenaStore();

  const data = store.venues.filter((v) => {
    if (district && district !== "all" && v.districtId !== district) return false;
    return true;
  });

  return NextResponse.json({ ok: true, data });
}
