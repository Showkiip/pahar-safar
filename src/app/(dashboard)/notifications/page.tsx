import type { Metadata } from "next";
import Link from "next/link";
import { savePreferences } from "@/actions/notifications";
import { ActionForm, SubmitButton } from "@/components/form";
import { Icon } from "@/components/admin-icons";
import { Panel } from "@/components/admin-ui";
import { EmptyState, PageBody, PageHeader } from "@/components/dashboard-ui";
import { cardClass } from "@/components/ui";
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
    <PageBody width="max-w-4xl">
      <PageHeader title={n.title} />

      <Panel flush>
        {rows.length === 0 ? (
          <EmptyState icon="bell" title={n.empty} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => (
              <li key={row.id}>
                <Link href={row.link} className={`flex items-start gap-3 px-5 py-4 hover:bg-slate-50 ${row.readAt ? "" : "bg-accent-soft/60"}`}>
                  <span className={`mt-1 flex h-8 w-8 flex-none items-center justify-center rounded-full ${row.readAt ? "bg-slate-100 text-slate-400" : "bg-accent text-white"}`}>
                    <Icon name="bell" className="h-4 w-4" />
                  </span>
                  <span className={`min-w-0 flex-1 text-sm ${row.readAt ? "text-slate-600" : "font-medium text-ink"}`}>{notificationText(row.type, row.params)}</span>
                  <span className="whitespace-nowrap text-xs text-slate-400">{timeText(row.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <ActionForm action={savePreferences} className={`${cardClass} mt-6 flex flex-wrap items-center justify-between gap-3`}>
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" name="notifyExternal" defaultChecked={user.notifyExternal} className="mt-0.5 h-4 w-4" />
          <span>
            {n.preference}
            <span className="block text-xs text-muted">{n.preferenceHint}</span>
          </span>
        </label>
        <SubmitButton variant="secondary">{n.save}</SubmitButton>
      </ActionForm>
    </PageBody>
  );
}
