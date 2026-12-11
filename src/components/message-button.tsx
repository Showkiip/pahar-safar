import type { ConversationKind } from "@prisma/client";
import Link from "next/link";
import { t } from "@/lib/strings";
import { Icon } from "./admin-icons";
import { btnSecondary, btnSmall } from "./ui";

// Opens (or starts) the one conversation about this booking, offer or team link.
// Not prefetched, because following the link starts the conversation.
export function MessageButton({ kind, refId, small = true, className = "" }: { kind: ConversationKind; refId: string; small?: boolean; className?: string }) {
  return (
    <Link
      href={`/messages/start?kind=${kind}&ref=${encodeURIComponent(refId)}`}
      prefetch={false}
      className={`${btnSecondary} ${small ? btnSmall : ""} ${className}`}
    >
      <Icon name="chat" className="h-4 w-4" />
      {t.chat.message}
    </Link>
  );
}
