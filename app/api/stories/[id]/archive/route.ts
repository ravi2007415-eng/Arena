import { member } from "@/lib/community";
import { serveMedia } from "@/lib/serve-media";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return member(request, async (db, { userId }) => {
    const { id } = await context.params;
    const story = await db.collection("stories").findOne({
      id, authorId: userId, expiresAt: { $lte: new Date().toISOString() },
    }, { projection: { media: 1 } });
    return serveMedia(request, story?.media);
  });
}
