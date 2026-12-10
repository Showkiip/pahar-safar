import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma, VerificationStatus } from "@prisma/client";
import { approveVendor, rejectVendor } from "@/actions/admin";
import { AdminSearch, AdminShell, FilterChips } from "@/components/admin-shell";
import { ActionButton, ActionForm, SubmitButton, TextInput } from "@/components/form";
import { Pagination } from "@/components/pagination";
import { cardClass } from "@/components/ui";
import { providerLabel } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.vendors, robots: { index: false } };

const PAGE_SIZE = 30;
const STATUS: Record<string, VerificationStatus> = {
  pending: "PENDING",
  approved: "APPROVED",
  rejected: "REJECTED",
  unsubmitted: "UNSUBMITTED",
};

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminVendorsPage({ searchParams }: Props) {
  await requireRole("ADMIN", "/admin/vendors");
  const a = t.admin;
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS ? sp.status : "pending";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);

  const where: Prisma.VendorWhereInput = {
    verificationStatus: STATUS[status],
    ...(q && {
      OR: [
        { displayName: { contains: q, mode: "insensitive" } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { phone: { contains: q } },
      ],
    }),
  };
  const [vendors, total, counts] = await Promise.all([
    prisma.vendor.findMany({
      where,
      orderBy: { createdAt: "asc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { documents: true, user: { select: { name: true, email: true } }, _count: { select: { listings: true } } },
    }),
    prisma.vendor.count({ where }),
    prisma.vendor.groupBy({ by: ["verificationStatus"], _count: true }),
  ]);
  const countFor = (key: string) => counts.find((c) => c.verificationStatus === STATUS[key])?._count ?? 0;

  return (
    <AdminShell active="vendors">
      <FilterChips
        base="/admin/vendors"
        current={status}
        q={q}
        options={Object.keys(STATUS).map((key) => ({ value: key, label: a.vendorStatus[key as keyof typeof a.vendorStatus], count: countFor(key) }))}
      />
      <AdminSearch base="/admin/vendors" status={status} q={q} />
      {vendors.length === 0 && <p className="py-12 text-center text-muted">{a.empty}</p>}
      <ul className="space-y-3">
        {vendors.map((vendor) => (
          <li key={vendor.id} className={cardClass}>
            <p className="font-semibold">
              {vendor.displayName} <span className="text-sm font-normal text-muted">· {providerLabel(vendor.kind, vendor.providerType)}</span>
            </p>
            <p className="text-sm text-muted">
              {vendor.user.name}
              {vendor.user.email && ` · ${vendor.user.email}`} · {t.seo.count(vendor._count.listings)}
            </p>
            <p className="mt-1 text-sm">{a.phone}: {vendor.phone ?? "-"}</p>
            <p className="text-sm">
              {a.payout}: {vendor.payoutMethod ? `${t.wizard.payoutMethods[vendor.payoutMethod]} ${vendor.payoutAccount}` : "-"}
            </p>
            {vendor.verificationNote && <p className="mt-1 text-sm text-danger">{vendor.verificationNote}</p>}
            <ul className="mt-2 flex flex-wrap gap-3 text-sm">
              {vendor.documents.length === 0 && <li className="text-muted">{a.noDocs}</li>}
              {vendor.documents.map((doc) => (
                <li key={doc.id}>
                  <Link href={`/admin/documents/${doc.id}`} target="_blank" className="font-semibold text-accent hover:underline">
                    {a.viewDoc}: {t.wizard.docTypes[doc.type]}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap items-start gap-3">
              {(status === "pending" || status === "unsubmitted") && (
                <Link href={`/admin/kyc?${new URLSearchParams({ q: vendor.user.email ?? vendor.displayName })}`} className="font-semibold text-accent hover:underline">
                  {a.kyc.reviewKyc}
                </Link>
              )}
              {status === "rejected" && <ActionButton action={approveVendor.bind(null, vendor.id)} variant="primary">{a.reinstate}</ActionButton>}
              {(status === "pending" || status === "approved") && (
                <ActionForm action={rejectVendor.bind(null, vendor.id)} className="flex-1 basis-60 space-y-2">
                  <TextInput name="reason" label={a.reason} maxLength={500} mark="required" />
                  <SubmitButton variant="secondary">{status === "pending" ? a.reject : a.suspend}</SubmitButton>
                </ActionForm>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/vendors?${new URLSearchParams({ status, q, page: String(p) })}`}
      />
    </AdminShell>
  );
}
