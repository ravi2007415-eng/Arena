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

  const body = (await request.json().catch(() => ({}))) as {
    content?: string;
    authorName?: string;
  };
  const content = (body.content ?? "").trim();
  if (content.length < 2) {
    return NextResponse.json({ ok: false, error: "Comment is too short." }, { status: 400 });
  }

  const comment = {
    id: `cmt-${Date.now()}`,
    authorName: {
      en: body.authorName?.trim() || "Arena Member",
      ta: body.authorName?.trim() || "Arena உறுப்பினர்",
    },
    authorInitials: "AM",
    authorRole: "Player" as const,
    content: { en: content, ta: content },
    createdAt: new Date().toISOString(),
    replies: [],
  };

  post.comments.unshift(comment);
  return NextResponse.json({ ok: true, data: comment }, { status: 201 });
}
