import type { BookingStatus, Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { adminCancelBooking } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, bookingRef, DataTable, IconLink, listParams, Person, RowActions, TableToolbar, TablePager, Td, Th, TONE, Tr } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.bookings, robots: { index: false } };

const PAGE_SIZE = 25;
const STATUSES: BookingStatus[] = ["REQUESTED", "CONFIRMED", "DISPUTED", "COMPLETED", "CANCELLED"];

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminBookingsPage({ searchParams }: Props) {
  const me = await requirePermission("bookings.view", "/admin/bookings");
  const canCancel = can(me.role, "bookings.manage");
  const a = t.admin;
  const ab = a.bookingAdmin;
  const sp = await searchParams;
  const status = sp.status === "all" ? "all" : (STATUSES.find((s) => s === sp.status) ?? "REQUESTED");
  const { q, page } = listParams(sp);

  const search: Prisma.BookingWhereInput = q
    ? {
        OR: [
          { listing: { title: { contains: q } } },
          { listing: { vendor: { displayName: { contains: q } } } },
          { tourist: { name: { contains: q } } },
          { tourist: { email: { contains: q } } },
          { id: { endsWith: q.toLowerCase() } },
        ],
      }
    : {};
  const where: Prisma.BookingWhereInput = { ...search, ...(status !== "all" && { status }) };
  const [bookings, total, counts] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: {
        tourist: { select: { id: true, name: true, email: true } },
        listing: { select: { id: true, title: true, vendor: { select: { id: true, displayName: true } } } },
      },
    }),
    prisma.booking.count({ where }),
    prisma.booking.groupBy({ by: ["status"], where: search, _count: true }),
  ]);

  const tabs = [
    ...STATUSES.map((s) => ({ value: s, label: t.booking.status[s], count: counts.find((c) => c.status === s)?._count ?? 0 })),
    { value: "all", label: a.reviewAdmin.all, count: counts.reduce((sum, c) => sum + c._count, 0) },
  ];

  return (
    <AdminShell active="bookings">
      <DataTable
        empty={bookings.length === 0}
        minWidth="min-w-[900px]"
        toolbar={<TableToolbar base="/admin/bookings" current={status} q={q} tabs={tabs} />}
        head={
          <>
            <Th>{ab.title}</Th>
            <Th>{a.tourist}</Th>
            <Th>{a.vendorLabel}</Th>
            <Th>{t.booking.startDate}</Th>
            <Th align="right">{t.booking.total}</Th>
            <Th>{a.users.status}</Th>
            <Th align="right">{a.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/bookings?${new URLSearchParams({ status, q, page: String(p) })}`} />}
      >
        {bookings.map((b) => (
          <Tr key={b.id}>
            <Td>
              <Link href={`/admin/bookings/${b.id}`} className="block max-w-[15rem] truncate font-medium text-slate-900 hover:text-accent hover:underline">
                {b.listing.title}
              </Link>
              <p className="text-xs text-slate-500">
                <span className="font-mono">#{bookingRef(b.id)}</span> · {formatDate(b.createdAt)}
              </p>
            </Td>
            <Td>
              <Person name={b.tourist.name} avatar={false} sub={b.tourist.email} />
            </Td>
            <Td>
              <p className="max-w-[10rem] truncate">{b.listing.vendor.displayName}</p>
            </Td>
            <Td className="whitespace-nowrap">{formatDate(b.startDate)}</Td>
            <Td align="right" className="whitespace-nowrap font-semibold text-slate-900">
              {formatPrice(b.totalPrice)}
            </Td>
            <Td>
              <Badge tone={TONE.booking[b.status]}>{t.booking.status[b.status]}</Badge>
            </Td>
            <Td align="right">
              <RowActions>
                <IconLink href={`/admin/bookings/${b.id}`} icon="view" label={a.ui.view} />
                {canCancel && (b.status === "REQUESTED" || b.status === "CONFIRMED") && (
                  <ActionDialog
                    action={adminCancelBooking.bind(null, b.id)}
                    icon="ban"
                    tone="danger"
                    label={ab.cancel}
                    title={ab.cancelTitle}
                    body={ab.cancelBody}
                    reason
                    success={ab.cancelled}
                  />
                )}
              </RowActions>
            </Td>
          </Tr>
        ))}
      </DataTable>
    </AdminShell>
  );
}
