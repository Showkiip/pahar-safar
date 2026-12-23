"use server";

import { sendMessageFor, type SendResult } from "@/lib/chat-service";
import { requireUser } from "@/lib/session";

export type { SendResult };

export async function sendMessage(conversationId: string, fd: FormData): Promise<SendResult> {
  const user = await requireUser("/messages");
  const files = fd.getAll("files").filter((v): v is File => v instanceof File && v.size > 0);
  return sendMessageFor(user, conversationId, String(fd.get("body") ?? ""), files);
}
