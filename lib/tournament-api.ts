import { NextResponse } from "next/server";
import { isMongoConfigured } from "./mongodb";
import { getTodayIsoDate } from "./utils";
import {
  isAllowedPosterUrl,
  normalizeTournamentPayload,
  validateTournamentInput,
  type TournamentFormPayload,
} from "./validation";

const recentSubmissionsByUser = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerMinute = 5;
  const timestamps = (recentSubmissionsByUser.get(userId) ?? []).filter(
    (ts) => now - ts < windowMs
  );
  if (timestamps.length >= maxPerMinute) {
    recentSubmissionsByUser.set(userId, timestamps);
    return true;
  }
  timestamps.push(now);
  recentSubmissionsByUser.set(userId, timestamps);
  return false;
}

export type AuthorizedTournamentRequest =
  | {
      ok: true;
      userId: string;
      payload: TournamentFormPayload;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function authorizeAndValidateTournamentRequest(
  request: Request
): Promise<AuthorizedTournamentRequest> {
  const authHeader = request.headers.get("authorization")?.trim();
  const organizerSecret = process.env.ARENA_API_SECRET?.trim();

  if (!organizerSecret || !authHeader || authHeader !== `Bearer ${organizerSecret}`) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Please sign in as an organizer first." },
        { status: 401 }
      ),
    };
  }

  const userId = request.headers.get("x-arena-user-id")?.trim() || "organizer";

  if (isRateLimited(userId)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Too many submissions. Please wait a minute and try again." },
        { status: 429 }
      ),
    };
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid request body." }, { status: 400 }),
    };
  }

  if (body.acceptedTerms !== true) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Please accept Arena's Terms of Use & Community Guidelines.",
          errors: {
            terms: "You must accept Arena's Terms of Use before posting.",
          },
        },
        { status: 400 }
      ),
    };
  }

  const payload = normalizeTournamentPayload(body);
  const validation = validateTournamentInput(payload);
  const errors: Record<string, string> = { ...validation.errors };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.start_date)) {
    errors.start_date = "Enter a valid start date.";
  } else if (payload.start_date < getTodayIsoDate()) {
    errors.start_date = "Tournament start date cannot be in the past.";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.last_register_date)) {
    errors.last_register_date = "Enter a valid last registration date.";
  }
  if (!isAllowedPosterUrl(payload.poster_url)) {
    errors.poster = "Upload a valid JPG, PNG, or WebP poster image (max 2 MB).";
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Please fix the highlighted fields.", errors },
        { status: 400 }
      ),
    };
  }

  if (!isMongoConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Waiting for MongoDB connection (set MONGODB_URI in .env.local)." },
        { status: 503 }
      ),
    };
  }

  return {
    ok: true,
    userId,
    payload,
  };
}
