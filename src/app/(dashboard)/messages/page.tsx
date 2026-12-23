import type { Metadata } from "next";
import { Icon } from "@/components/admin-icons";
import { ChatInbox, chatHeight } from "@/components/chat-inbox";
import { inbox } from "@/lib/chat";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.chat.title, robots: { index: false } };

export default async function MessagesPage() {
  const user = await requireUser("/messages");
  const items = await inbox(user.id);
  return (
    <div className={`-mx-4 -my-6 flex overflow-hidden border-slate-200 bg-white sm:mx-0 sm:my-0 sm:rounded-xl sm:border sm:shadow-sm ${chatHeight}`}>
      <div className="w-full lg:w-80 lg:flex-none lg:border-r lg:border-slate-200 xl:w-96">
        <ChatInbox items={items} />
      </div>
      <div className="hidden flex-1 flex-col items-center justify-center bg-slate-50 text-center lg:flex">
        <Icon name="requests" className="h-10 w-10 text-slate-300" />
        <p className="mt-3 text-sm text-slate-500">{items.length ? t.chat.pick : t.chat.intro}</p>
      </div>
    </div>
  );
}
