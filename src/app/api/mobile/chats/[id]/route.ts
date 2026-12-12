import { chatContext, markRead, memberConversation, messagesAfter, otherParty, recentMessages } from "@/lib/chat";
import { MESSAGE_MAX } from "@/lib/chat-rules";
import { sendMessageFor } from "@/lib/chat-service";
import { fail, ok, signedIn } from "@/lib/mobile-api";
import { t } from "@/lib/strings";

type Context = { params: Promise<{ id: string }> };

// The conversation and its latest messages, or only those after ?after=<ISO time>.
// Reading them marks the conversation read.
export const GET = signedIn(async (user, request, { params }: Context) => {
  const { id } = await params;
  const conversation = await memberConversation(id, user.id);
  const context = conversation && (await chatContext(conversation.kind, conversation.refId));
  if (!conversation || !context) return fail(404, t.chat.notAllowed);

  const after = new URL(request.url).searchParams.get("after");
  const since = after ? new Date(after) : null;
  const messages = since && !Number.isNaN(since.getTime()) ? await messagesAfter(id, user.id, since) : await recentMessages(id, user.id);
  if (messages.length || !since) await markRead(id, user.id);

  return ok({
    chat: {
      id,
      other: otherParty(context, user.id).name,
      title: context.title,
      subtitle: context.subtitle,
      open: context.open,
      contactAllowed: context.contactAllowed,
      maxLength: MESSAGE_MAX,
      // The trip the chat is about, with the request to open from the top of the chat.
      about: context.about ?? null,
    },
    // Files open on the website; the app shows their names.
    messages: messages.map((m) => ({ ...m, attachments: m.attachments.map((a) => ({ name: a.name, type: a.type })) })),
  });
});

export const POST = signedIn(async (user, request, { params }: Context) => {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { body?: unknown } | null;
  const text = typeof body?.body === "string" ? body.body.slice(0, MESSAGE_MAX + 1) : "";
  const result = await sendMessageFor(user, id, text, []);
  if (result.error || !result.message) return fail(409, result.error ?? t.chat.failed);
  return ok({ message: { ...result.message, attachments: [] } });
});
