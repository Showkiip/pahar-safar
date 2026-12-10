import type { Prisma, VerificationStatus } from "@prisma/client";
import type { Metadata } from "next";
import { approveKyc, rejectKyc } from "@/actions/kyc";
import { ActionDialog } from "@/components/admin-actions";
import { Icon } from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DataTable, IconLink, listParams, Person, RowActions, TableToolbar, TablePager, Td, Th, TONE, Tr } from "@/components/admin-ui";
import { formatIdNumber, providerLabel } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.kyc, robots: { index: false } };

const PAGE_SIZE = 25;
const STATUS: Record<string, VerificationStatus> = { pending: "PENDING", approved: "APPROVED", rejected: "REJECTED" };

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminKycPage({ searchParams }: Props) {
  await requirePermission("kyc.review", "/admin/kyc");
  const a = t.admin;
  const ak = a.kycAdmin;
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS ? sp.status : "pending";
  const { q, page } = listParams(sp);

  const search: Prisma.KycWhereInput = q
    ? {
        OR: [
          { legalName: { contains: q } },
          { idNumber: { contains: q.replace(/[\s-]/g, "").toUpperCase() } },
          { user: { email: { contains: q } } },
          { user: { vendor: { displayName: { contains: q } } } },
        ],
      }
    : {};
  const where: Prisma.KycWhereInput = { ...search, status: STATUS[status] };
  const [checks, total, counts] = await Promise.all([
    prisma.kyc.findMany({
      where,
      // Oldest first, so nobody waits longest.
      orderBy: { submittedAt: status === "pending" ? "asc" : "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: {
        _count: { select: { documents: true } },
        user: { select: { id: true, email: true, phone: true, role: true, vendor: { select: { displayName: true, kind: true, providerType: true } } } },
      },
    }),
    prisma.kyc.count({ where }),
    prisma.kyc.groupBy({ by: ["status"], where: search, _count: true }),
  ]);

  // One ID on several accounts is a warning sign worth checking by hand.
  const duplicates = checks.length
    ? await prisma.kyc.findMany({
        where: { OR: checks.map((c) => ({ idType: c.idType, idNumber: c.idNumber, NOT: { id: c.id } })) },
        select: { idType: true, idNumber: true },
      })
    : [];

  return (
    <AdminShell active="kyc">
      <DataTable
        empty={checks.length === 0}
        toolbar={
          <TableToolbar
            base="/admin/kyc"
            current={status}
            q={q}
            tabs={Object.keys(STATUS).map((key) => ({
              value: key,
              label: a.kyc.statuses[key as keyof typeof a.kyc.statuses],
              count: counts.find((c) => c.status === STATUS[key])?._count ?? 0,
            }))}
          />
        }
        head={
          <>
            <Th>{ak.person}</Th>
            <Th>{a.kyc.account}</Th>
            <Th>{ak.document}</Th>
            <Th>{a.kyc.submitted}</Th>
            <Th>{a.users.status}</Th>
            <Th align="right">{a.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/kyc?${new URLSearchParams({ status, q, page: String(p) })}`} />}
      >
        {checks.map((kyc) => {
          const dupe = duplicates.some((d) => d.idType === kyc.idType && d.idNumber === kyc.idNumber);
          const vendor = kyc.user.vendor;
          return (
            <Tr key={kyc.id}>
              <Td>
                <Person name={kyc.legalName} href={`/admin/kyc/${kyc.id}`} sub={kyc.user.email ?? kyc.user.phone} />
              </Td>
              <Td>
                <p className="font-medium text-slate-900">{vendor ? vendor.displayName : a.roles[kyc.user.role]}</p>
                {vendor && <p className="text-xs text-slate-500">{providerLabel(vendor.kind, vendor.providerType)}</p>}
              </Td>
              <Td>
                <p className="font-mono text-xs text-slate-900">{formatIdNumber(kyc.idType, kyc.idNumber)}</p>
                <p className="flex items-center gap-1 text-xs text-slate-500">
                  {t.kyc.idTypes[kyc.idType]} · {kyc._count.documents} <Icon name="doc" className="h-3.5 w-3.5" />
                  {dupe && (
                    <span className="ml-1 font-semibold text-red-600" title={ak.duplicateTitle}>
                      ⚠
                    </span>
                  )}
                </p>
              </Td>
              <Td className="whitespace-nowrap">{formatDate(kyc.submittedAt)}</Td>
              <Td>
                <Badge tone={TONE.verification[kyc.status]}>{a.verification[kyc.status]}</Badge>
              </Td>
              <Td align="right">
                <RowActions>
                  <IconLink href={`/admin/kyc/${kyc.id}`} icon="view" label={a.ui.view} />
                  {kyc.status !== "APPROVED" && (
                    <ActionDialog
                      action={approveKyc.bind(null, kyc.id)}
                      icon="check"
                      tone="primary"
                      label={kyc.status === "REJECTED" ? a.reinstate : a.approve}
                      title={ak.approveTitle}
                      body={ak.approveBody}
                      success={ak.approved}
                    />
                  )}
                  {kyc.status !== "REJECTED" && (
                    <ActionDialog
                      action={rejectKyc.bind(null, kyc.id)}
                      icon="x"
                      tone="danger"
                      label={kyc.status === "PENDING" ? a.reject : a.suspend}
                      title={ak.rejectTitle}
                      body={ak.rejectBody}
                      reason
                      success={ak.rejected}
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
