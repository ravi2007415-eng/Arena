import { NextResponse } from "next/server";
import { resetArenaStore } from "@/lib/server-arena-store";

export async function POST() {
  const store = resetArenaStore();
  return NextResponse.json({
    ok: true,
    data: {
      fixtures: store.fixtures.length,
      notifications: store.notifications.length,
    },
  });
}
