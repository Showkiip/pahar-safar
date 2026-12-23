import { inbox } from "@/lib/chat";
import { ok, signedIn } from "@/lib/mobile-api";

// This person's conversations, newest first, with unread counts.
export const GET = signedIn(async (user) => {
  const items = await inbox(user.id);
  return ok({
    unread: items.reduce((n, item) => n + item.unread, 0),
    chats: items.map((item) => ({ ...item, lastMessageAt: item.lastMessageAt.toISOString() })),
  });
});
