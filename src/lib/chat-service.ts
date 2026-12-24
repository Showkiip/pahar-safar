import { chatContext, memberConversation, otherParty, toChatMessage, type ChatMessage } from "./chat";
import type { StoredAttachment } from "./chat-attachments";
import { MESSAGES_PER_MINUTE, NEW_CHATS_PER_DAY, attachmentName, checkMessage, cleanBody, vendorMustWait } from "./chat-rules";
import { findContact } from "./contact-detection";
import { logContactBlock } from "./contact-guard";
import { prisma } from "./db";
import { notify } from "./notifications";
import { rateLimit } from "./rate-limit";
import { publish } from "./realtime";
import { UploadError, storePrivateDocument, validateDocument } from "./storage";
import { t } from "./strings";

export type SendResult = { error?: string; message?: ChatMessage };

// Sends a message in a conversation the person is in. Shared by the website and the
// mobile app.
export async function sendMessageFor(
  user: { id: string; name: string },
  conversationId: string,
  rawBody: string,
  files: File[],
): Promise<SendResult> {
  const conversation = await memberConversation(conversationId, user.id);
  const context = conversation && (await chatContext(conversation.kind, conversation.refId));
  if (!conversation || !context) return { error: t.chat.notAllowed };
  if (!context.open) return { error: context.kind === "REQUEST" ? t.chat.readOnly : t.chat.notAllowed };

  const other = await prisma.user.findUnique({ where: { id: otherParty(context, user.id).id }, select: { deletedAt: true } });
  if (other?.deletedAt) return { error: t.chat.deletedUser };

  if (!(await rateLimit(`chat:${user.id}`, MESSAGES_PER_MINUTE, 60))) return { error: t.chat.tooFast };

  const body = cleanBody(rawBody);
  const problem = checkMessage(body, files.length, context.contactAllowed);
  if (problem === t.contact.blocked) {
    const hit = findContact(body);
    if (hit) await logContactBlock(user.id, "CHAT", hit, body);
  }
  if (problem) return { error: problem };

  // Before an offer, a vendor writes a few messages at most until the traveller answers.
  if (context.kind === "REQUEST" && user.id === context.vendorUserId) {
    const [sent, replies] = await Promise.all([
      prisma.message.count({ where: { conversationId, senderId: user.id } }),
      prisma.message.count({ where: { conversationId, senderId: { not: user.id } } }),
    ]);
    const wait = vendorMustWait(sent, replies > 0, !!context.vendorHasOffer);
    if (wait) return { error: wait };
    if (sent === 0 && !context.vendorHasOffer && !(await rateLimit(`chatstart:${user.id}`, NEW_CHATS_PER_DAY, 86400))) {
      return { error: t.chat.tooManyNewChats };
    }
  }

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
