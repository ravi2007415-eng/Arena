import { fail, member, ok } from "@/lib/community";
import { literalSearch } from "@/lib/message-actions";
import { conversationFor, readMessages } from "../../../thread";

// Search text stays out of URL logs. A search must not mark older messages read.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return member(request, async (db, { userId }) => {
    const { id } = await context.params;
    const search = literalSearch((await request.json().catch(() => null))?.q);
    if (!search) return fail("Enter a search term of up to 100 characters.");
    if (!await conversationFor(db, id, userId)) return fail("Conversation unavailable.", 404);
    return ok({ data: await readMessages(db, id, userId, search) });
  });
}
