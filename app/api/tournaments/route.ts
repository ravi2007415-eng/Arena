import { NextResponse } from "next/server";
import { authorizeAndValidateTournamentRequest } from "@/lib/tournament-api";

export async function POST(request: Request) {
  const checked = await authorizeAndValidateTournamentRequest(request);
  if (!checked.ok) {
    return checked.response;
  }

  return NextResponse.json(
    {
      error: "Waiting for MongoDB driver setup to persist tournament notices.",
      payload: checked.payload,
    },
    { status: 503 }
  );
}
