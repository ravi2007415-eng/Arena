import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-session";

export async function GET(request: Request) {
  const session = await getSessionUser(request);
  return NextResponse.json({ ok: true, user: session });
}
