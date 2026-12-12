import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/admin-icons";
import { ChatInbox, chatHeight } from "@/components/chat-inbox";
import { ChatThread } from "@/components/chat-thread";
import { chatContext, inbox, markRead, memberConversation, otherParty, recentMessages } from "@/lib/chat";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.chat.title, robots: { index: false } };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/messages/${id}`);
  const conversation = await memberConversation(id, user.id);
  const context = conversation && (await chatContext(conversation.kind, conversation.refId));
  if (!conversation || !context) notFound();

  // Read before the inbox is built, so this conversation shows no unread count.
  await markRead(id, user.id);
  const [messages, items] = await Promise.all([recentMessages(id, user.id), inbox(user.id)]);
  const other = otherParty(context, user.id);

  return (
    <div className={`-mx-4 -my-6 flex overflow-hidden border-slate-200 bg-white sm:mx-0 sm:my-0 sm:rounded-xl sm:border sm:shadow-sm ${chatHeight}`}>
      <div className="hidden lg:block lg:w-80 lg:flex-none lg:border-r lg:border-slate-200 xl:w-96">
        <ChatInbox items={items} activeId={id} />
      </div>
      <section className="flex min-w-0 flex-1 flex-col" aria-label={other.name}>
        <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5 sm:px-4">
          <Link href="/messages" className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label={t.chat.back}>
            <Icon name="back" className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-ink">{other.name}</p>
            <p className="truncate text-xs text-slate-500">
              {context.title} · {context.subtitle}
            </p>
          </div>
          <Link
            href={context.links[user.id]}
            className="flex-none rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t.chat.kinds[context.kind]}
          </Link>
        </header>
        {context.about && (
          <Link
            href={context.links[user.id]}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 sm:px-4"
          >
            <span className="font-semibold text-ink">{t.chat.aboutTrip}:</span>
            <span>{context.about.title}</span>
            <span>{context.about.dates}</span>
            <span>{t.chat.people(context.about.people)}</span>
            {context.about.budget && <span>{t.chat.budget(context.about.budget)}</span>}
            {context.about.offer && (
              <span className="font-semibold text-ink">
                {t.chat.offerOf(context.about.offer.price)} · {context.about.offer.status}
              </span>
            )}
          </Link>
        )}
        <ChatThread conversationId={id} initial={messages} contactAllowed={context.contactAllowed} open={context.open} />
      </section>
    </div>
  );
}
