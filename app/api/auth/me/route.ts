import { NextResponse } from "next/server";
import { getSessionUser, SessionStorageUnavailableError } from "@/lib/auth-session";

export async function GET(request: Request) {
  try {
    const session = await getSessionUser(request);
    return NextResponse.json({ ok: true, user: session });
  } catch (error) {
    if (error instanceof SessionStorageUnavailableError) {
      return NextResponse.json(
        { ok: false, error: "Account storage is temporarily unavailable." },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: false, error: "Unable to check the session." }, { status: 503 });
  }
}
