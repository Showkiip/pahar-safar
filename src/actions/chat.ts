"use server";

import { chatContext, memberConversation, otherParty, toChatMessage, type ChatMessage } from "@/lib/chat";
import type { StoredAttachment } from "@/lib/chat-attachments";
import { MESSAGES_PER_MINUTE, attachmentName, checkMessage, cleanBody } from "@/lib/chat-rules";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { publish } from "@/lib/realtime";
import { requireUser } from "@/lib/session";
import { UploadError, storePrivateDocument, validateDocument } from "@/lib/storage";
import { t } from "@/lib/strings";

export type SendResult = { error?: string; message?: ChatMessage };

export async function sendMessage(conversationId: string, fd: FormData): Promise<SendResult> {
  const user = await requireUser("/messages");
  const conversation = await memberConversation(conversationId, user.id);
  const context = conversation && (await chatContext(conversation.kind, conversation.refId));
  if (!conversation || !context || !context.open) return { error: t.chat.notAllowed };

  if (!(await rateLimit(`chat:${user.id}`, MESSAGES_PER_MINUTE, 60))) return { error: t.chat.tooFast };

  const body = cleanBody(String(fd.get("body") ?? ""));
  const files = fd.getAll("files").filter((v): v is File => v instanceof File && v.size > 0);
  const problem = checkMessage(body, files.length, context.contactAllowed);
  if (problem) return { error: problem };

  let inspected: Awaited<ReturnType<typeof validateDocument>>[];
  try {
    inspected = await Promise.all(files.map(validateDocument));
  } catch (error) {
    if (error instanceof UploadError) return { error: error.message };
    throw error;
  }
  const attachments: StoredAttachment[] = await Promise.all(
    inspected.map(async (item, i) => {
      const stored = await storePrivateDocument(item);
      return {
        key: stored.storageKey,
        type: stored.contentType,
        name: attachmentName(files[i].name, stored.contentType),
        size: item.buffer.length,
      };
    }),
  );

  const recipient = otherParty(context, user.id);
  // One alert per burst: only when the other person had nothing unread here yet.
  const recipientMember = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId: recipient.id } },
    select: { lastReadAt: true },
  });
  const alreadyUnread = await prisma.message.count({
    where: {
      conversationId,
      senderId: { not: recipient.id },
      ...(recipientMember?.lastReadAt && { createdAt: { gt: recipientMember.lastReadAt } }),
    },
  });

  const now = new Date();
  const [message] = await prisma.$transaction([
    prisma.message.create({ data: { conversationId, senderId: user.id, body, attachments, createdAt: now } }),
    prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } }),
    prisma.conversationMember.updateMany({ where: { conversationId, userId: user.id }, data: { lastReadAt: now } }),
  ]);

  if (alreadyUnread === 0) {
    await notify(recipient.id, "newMessage", { name: context.names[user.id] ?? user.name, trip: context.title }, `/messages/${conversationId}`);
  }
  // The sender's other tabs and devices update too.
  await publish([recipient.id, user.id], "message", { conversationId });

  return { message: toChatMessage(message, user.id) };
}
