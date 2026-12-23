import { asChatAttachments } from "@/lib/chat-attachments";
import { memberConversation } from "@/lib/chat";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { readPrivateDocument } from "@/lib/storage";

// Chat photos and PDFs are private: only the two people in the conversation get them.
export async function GET(_: Request, { params }: { params: Promise<{ messageId: string; index: string }> }) {
  const notFound = () => new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return notFound();

  const { messageId, index } = await params;
  const message = await prisma.message.findUnique({ where: { id: messageId }, select: { conversationId: true, attachments: true } });
  if (!message || !(await memberConversation(message.conversationId, user.id))) return notFound();

  const file = asChatAttachments(message.attachments)[Number(index)];
  const body = file && (await readPrivateDocument(file.key).catch(() => null));
  if (!file || !body) return notFound();

  const pdf = file.type === "application/pdf";
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `inline; filename="${file.name.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      // A PDF opens in the browser's viewer without access to the site.
      ...(pdf && { "Content-Security-Policy": "sandbox" }),
    },
  });
}
