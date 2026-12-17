import { NextResponse } from "next/server";
import { getArenaStore } from "@/lib/server-arena-store";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const store = getArenaStore();
  const post = store.posts.find((p) => p.id === id);
  if (!post) {
    return NextResponse.json({ ok: false, error: "Post not found." }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as { kind?: string };
  if (body.kind === "support") post.supportCount += 1;
  else if (body.kind === "interested") post.interestedCount += 1;
  else if (body.kind === "attending") post.attendingCount += 1;

  return NextResponse.json({ ok: true, data: post });
}
