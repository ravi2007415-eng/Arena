import { NextResponse } from "next/server";
import { isValidUuid } from "@/lib/admin-auth";
import { authorizeAndValidateTournamentRequest } from "@/lib/tournament-api";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid tournament id." }, { status: 400 });
  }

  return NextResponse.json(
    { error: "Waiting for MongoDB connection (set MONGODB_URI in .env.local)." },
    { status: 503 }
  );
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid tournament id." }, { status: 400 });
  }
  const checked = await authorizeAndValidateTournamentRequest(request);
  if (!checked.ok) {
    return checked.response;
  }

  return NextResponse.json(
    { error: "Waiting for MongoDB driver setup to update tournament notices." },
    { status: 503 }
  );
}

export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid tournament id." }, { status: 400 });
  }

  const authHeader = request.headers.get("authorization")?.trim();
  const organizerSecret = process.env.ARENA_API_SECRET?.trim();
  if (!organizerSecret || !authHeader || authHeader !== `Bearer ${organizerSecret}`) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  return NextResponse.json(
    { error: "Waiting for MongoDB driver setup to delete tournament notices." },
    { status: 503 }
  );
}
