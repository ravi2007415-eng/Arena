import { NextResponse } from "next/server";
import { getArenaStore } from "@/lib/server-arena-store";

export async function GET() {
  const store = getArenaStore();
  return NextResponse.json({ ok: true, data: store.notifications });
}
