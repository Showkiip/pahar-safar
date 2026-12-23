import type { ConversationKind } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { openConversation } from "@/lib/chat";
import { requireUser } from "@/lib/session";

const KINDS: ConversationKind[] = ["BOOKING", "OFFER", "TEAM", "REQUEST"];

// The "Message" buttons link here. Opens the one conversation about this booking,
// offer or team link (starting it if needed) and goes to it. Only the two people
// involved get through; everyone else sees "not found".
export default async function StartConversationPage({ searchParams }: { searchParams: Promise<{ kind?: string; ref?: string }> }) {
  const { kind, ref } = await searchParams;
  const user = await requireUser("/messages");
  if (!kind || !ref || !KINDS.includes(kind as ConversationKind)) notFound();
  const id = await openConversation(user.id, kind as ConversationKind, ref);
  if (!id) notFound();
  redirect(`/messages/${id}`);
}
