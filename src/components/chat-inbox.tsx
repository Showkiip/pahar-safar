import Link from "next/link";
import type { InboxItem } from "@/lib/chat";
import { t } from "@/lib/strings";
import { Icon } from "./admin-icons";

const c = t.chat;

function when(date: Date) {
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay
    ? date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// Fills the space under the top bar, so the message list scrolls and the box to type
// in stays in view, on phones too.
export const chatHeight = "h-[calc(100dvh-4rem)] sm:h-[calc(100dvh-4rem-3rem)] lg:h-[calc(100dvh-4rem-4rem)]";

export function ChatInbox({ items, activeId }: { items: InboxItem[]; activeId?: string }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-slate-200 px-4 py-3.5">
        <h1 className="text-lg font-semibold text-ink">{c.title}</h1>
      </div>
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Icon name="requests" className="h-6 w-6" />
          </span>
          <p className="mt-3 font-medium text-ink">{c.empty}</p>
          <p className="mt-1 text-sm text-slate-500">{c.emptyHint}</p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
          {items.map((item) => {
            const active = item.id === activeId;
            return (
              <li key={item.id}>
                <Link
                  href={`/messages/${item.id}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex gap-3 px-4 py-3 transition-colors ${active ? "bg-accent-soft" : "hover:bg-slate-50"}`}
                >
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700">
                    {initials(item.other)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${item.unread ? "font-bold text-ink" : "font-semibold text-ink"}`}>{item.other}</span>
                      <span className="flex-none text-[11px] text-slate-400">{when(item.lastMessageAt)}</span>
                    </span>
                    <span className="block truncate text-xs text-slate-500">{item.title}</span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${item.unread ? "font-medium text-ink" : "text-slate-500"}`}>{item.preview}</span>
                      {item.unread > 0 && (
                        <span className="flex-none rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white" aria-label={c.unread(item.unread)}>
                          {item.unread}
                        </span>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
