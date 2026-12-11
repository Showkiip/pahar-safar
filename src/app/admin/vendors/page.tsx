import type { Metadata } from "next";
import type { Prisma, VerificationStatus } from "@prisma/client";
import { approveVendor, rejectVendor } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DataTable, IconLink, listParams, Person, RowActions, TableToolbar, TablePager, Td, Th, TONE, Tr } from "@/components/admin-ui";
import { providerLabel } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.vendors, robots: { index: false } };

const PAGE_SIZE = 25;
const STATUS: Record<string, VerificationStatus | undefined> = {
  pending: "PENDING",
  approved: "APPROVED",
  rejected: "REJECTED",
  unsubmitted: "UNSUBMITTED",
  all: undefined,
};

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminVendorsPage({ searchParams }: Props) {
  await requirePermission("vendors.manage", "/admin/vendors");
  const a = t.admin;
  const av = a.vendorAdmin;
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS ? sp.status : "pending";
  const { q, page } = listParams(sp);

  const search: Prisma.VendorWhereInput = q
    ? { OR: [{ displayName: { contains: q } }, { user: { email: { contains: q } } }, { phone: { contains: q } }] }
    : {};
  const where: Prisma.VendorWhereInput = { ...search, ...(STATUS[status] && { verificationStatus: STATUS[status] }) };
  const [vendors, total, counts] = await Promise.all([
    prisma.vendor.findMany({
      where,
      orderBy: { createdAt: status === "pending" ? "asc" : "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { user: { select: { email: true, phone: true, kyc: { select: { status: true } } } }, _count: { select: { listings: { where: { status: { not: "CUSTOM" } } } } } },
    }),
    prisma.vendor.count({ where }),
    prisma.vendor.groupBy({ by: ["verificationStatus"], where: search, _count: true }),
  ]);
  const countFor = (key: string) =>
    key === "all" ? counts.reduce((sum, c) => sum + c._count, 0) : (counts.find((c) => c.verificationStatus === STATUS[key])?._count ?? 0);
  const tabLabel = (key: string) => (key === "all" ? a.reviewAdmin.all : a.vendorStatus[key as keyof typeof a.vendorStatus]);

  return (
    <AdminShell active="vendors">
      <DataTable
        empty={vendors.length === 0}
        toolbar={<TableToolbar base="/admin/vendors" current={status} q={q} tabs={Object.keys(STATUS).map((key) => ({ value: key, label: tabLabel(key), count: countFor(key) }))} />}
        head={
          <>
            <Th>{av.title}</Th>
            <Th>{av.type}</Th>
            <Th>{av.listings}</Th>
            <Th>{av.level}</Th>
            <Th>{a.users.status}</Th>
            <Th>{a.joined}</Th>
            <Th align="right">{a.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/vendors?${new URLSearchParams({ status, q, page: String(p) })}`} />}
      >
        {vendors.map((vendor) => {
          const s = vendor.verificationStatus;
          const kycApproved = vendor.user.kyc?.status === "APPROVED";
          return (
            <Tr key={vendor.id}>
              <Td>
                <Person name={vendor.displayName} href={`/admin/vendors/${vendor.id}`} sub={vendor.user.email ?? vendor.user.phone ?? vendor.phone} />
              </Td>
              <Td className="whitespace-nowrap">{providerLabel(vendor.kind, vendor.providerType)}</Td>
              <Td>{vendor._count.listings}</Td>
              <Td>{av.levels[vendor.level]}</Td>
              <Td>
                <Badge tone={TONE.verification[s]}>{a.verification[s]}</Badge>
              </Td>
              <Td className="whitespace-nowrap">{formatDate(vendor.createdAt)}</Td>
              <Td align="right">
                <RowActions>
                  <IconLink href={`/admin/vendors/${vendor.id}`} icon="view" label={a.ui.view} />
                  {(s === "PENDING" || s === "REJECTED") && kycApproved && (
                    <ActionDialog
                      action={approveVendor.bind(null, vendor.id)}
                      icon="check"
                      tone="primary"
                      label={s === "REJECTED" ? a.reinstate : a.approve}
                      title={av.reinstateTitle}
                      body={av.reinstateBody}
                      success={av.approved}
                    />
                  )}
                  {(s === "PENDING" || s === "APPROVED") && (
                    <ActionDialog
                      action={rejectVendor.bind(null, vendor.id)}
                      icon={s === "PENDING" ? "x" : "ban"}
                      tone="danger"
                      label={s === "PENDING" ? a.reject : a.suspend}
                      title={s === "PENDING" ? av.rejectTitle : av.suspendTitle}
                      body={av.rejectBody}
                      reason
                      success={av.rejected}
                    />
                  )}
                </RowActions>
              </Td>
            </Tr>
          );
        })}
      </DataTable>
    </AdminShell>
  );
}
