import { NextResponse } from "next/server";
import type { FeedPost, MatchLevel, PostType, SportId } from "@/lib/arena-types";
import { canAccessAdmin, hasPermission } from "@/lib/rbac";
import { getArenaStore } from "@/lib/server-arena-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const store = getArenaStore();

  const district = searchParams.get("district") ?? "all";
  const sport = searchParams.get("sport") ?? "all";
  const type = searchParams.get("type") ?? "all";
  const level = searchParams.get("level") ?? "all";
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  const list = store.posts.filter((p) => {
    if (!p.approved || p.isDraft) return false;
    if (district !== "all" && district !== "near_me" && p.districtId !== district) return false;
    if (sport !== "all" && p.sport !== (sport as SportId)) return false;
    if (level !== "all" && p.matchLevel !== (level as MatchLevel)) return false;
    if (type !== "all") {
      if (type === "players" && p.type !== "player_available" && p.type !== "looking_for_players") {
        return false;
      } else if (type === "matches" && p.type !== "match") {
        return false;
      } else if (type !== "players" && type !== "matches" && p.type !== type) {
        return false;
      }
    }
    if (q) {
      const hay = `${p.title.en} ${p.title.ta} ${p.content.en} ${p.content.ta} ${p.authorName.en} ${p.authorName.ta} ${p.districtId} ${p.sport}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({ ok: true, data: list });
}

export async function POST(request: Request) {
  const roleHeader = request.headers.get("x-arena-role") ?? "viewer";
  if (!hasPermission(roleHeader as "player" | "organizer" | "admin", "submit:fixture")) {
    return NextResponse.json(
      { ok: false, error: "Sign in as Player, Organizer, or Admin to publish posts." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.titleEn !== "string" || body.titleEn.trim().length < 5) {
    return NextResponse.json(
      { ok: false, error: "Post title must be at least 5 characters." },
      { status: 400 }
    );
  }

  const store = getArenaStore();
  const isAdmin = canAccessAdmin(roleHeader as "admin");
  const sport = String(body.sport ?? "volleyball") as SportId;
  const created: FeedPost = {
    id: `post-${Date.now()}`,
    type: (body.type as PostType) ?? "match",
    authorId: "user-organizer",
    authorName: {
      en: String(body.authorName ?? "Arena Member"),
      ta: String(body.authorName ?? "Arena உறுப்பினர்"),
    },
    authorInitials: String(body.authorName ?? "AM").slice(0, 2).toUpperCase(),
    authorRole: "Organizer",
    authorVerified: isAdmin,
    sport,
    matchLevel: (body.matchLevel as MatchLevel) ?? "local",
    districtId: String(body.districtId ?? "chennai"),
    title: {
      en: body.titleEn.trim(),
      ta: typeof body.titleTa === "string" && body.titleTa.trim() ? body.titleTa.trim() : body.titleEn.trim(),
    },
    content: {
      en: String(body.contentEn ?? body.titleEn),
      ta: String(body.contentTa ?? body.contentEn ?? body.titleEn),
    },
    supportCount: 0,
    interestedCount: 0,
    attendingCount: 0,
    comments: [],
    createdAt: new Date().toISOString(),
    approved: isAdmin,
  };

  store.posts.unshift(created);
  return NextResponse.json({ ok: true, data: created }, { status: 201 });
}
