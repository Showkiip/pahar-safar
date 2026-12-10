import type { Metadata } from "next";
import Link from "next/link";
import { savePreferences } from "@/actions/notifications";
import { ActionForm, SubmitButton } from "@/components/form";
import { AccountNav } from "@/components/account-nav";
import { pageClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { notificationText } from "@/lib/notifications";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.notifications.title, robots: { index: false } };

function timeText(date: Date) {
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" });
}

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const n = t.notifications;
  const rows = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  // Unread items stay highlighted for this visit, then count as read.
  await prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });

  return (
    <div className={`${pageClass} max-w-3xl py-6`}>
      <h1 className="mb-4 text-2xl font-bold">{n.title}</h1>
      <AccountNav active="notifications" role={user.role} />

      {rows.length === 0 && <p className="py-16 text-center text-muted">{n.empty}</p>}
      <ul className="mt-5 divide-y divide-line rounded-lg border border-line empty:hidden">
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={row.link} className={`flex items-start justify-between gap-4 p-4 hover:bg-gray-50 ${row.readAt ? "" : "bg-accent-soft"}`}>
              <span className="text-sm">{notificationText(row.type, row.params)}</span>
              <span className="whitespace-nowrap text-xs text-muted">{timeText(row.createdAt)}</span>
            </Link>
          </li>
        ))}
      </ul>

      <ActionForm action={savePreferences} className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-4">
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" name="notifyExternal" defaultChecked={user.notifyExternal} className="mt-0.5 h-4 w-4" />
          <span>
            {n.preference}
            <span className="block text-xs text-muted">{n.preferenceHint}</span>
          </span>
        </label>
        <SubmitButton variant="secondary">{n.save}</SubmitButton>
      </ActionForm>
    </div>
  );
}
