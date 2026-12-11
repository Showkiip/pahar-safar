import { markRead, memberConversation, messagesAfter, recentMessages } from "@/lib/chat";
import { getCurrentUser } from "@/lib/session";

// New messages for an open conversation, after the given time. Reading them marks the
// conversation read. Answers 404 to anyone who is not in it.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const { id } = await params;
  const conversation = user && (await memberConversation(id, user.id));
  if (!user || !conversation) return Response.json({ error: "Not found" }, { status: 404 });

  const after = new URL(request.url).searchParams.get("after");
  const since = after ? new Date(after) : null;
  const messages =
    since && !Number.isNaN(since.getTime()) ? await messagesAfter(id, user.id, since) : await recentMessages(id, user.id);
  if (messages.length) await markRead(id, user.id);

  return Response.json({ messages }, { headers: { "Cache-Control": "private, no-store" } });
}
