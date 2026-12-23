import { NextResponse } from "next/server";

export function storageUnavailableResponse(message = "Database storage is temporarily unavailable.") {
  return NextResponse.json({ ok: false, error: message }, { status: 503 });
}
