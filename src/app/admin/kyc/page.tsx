import type { Prisma, VerificationStatus } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { approveKyc, rejectKyc } from "@/actions/kyc";
import { AdminSearch, AdminShell, FilterChips } from "@/components/admin-shell";
import { ActionButton, ActionForm, SubmitButton, TextInput } from "@/components/form";
import { Pagination } from "@/components/pagination";
import { cardClass } from "@/components/ui";
import { ageOn, formatIdNumber, providerLabel } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { formatDate, toDateString, todayInPakistan } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.kyc, robots: { index: false } };

const PAGE_SIZE = 20;
const STATUS: Record<string, VerificationStatus> = { pending: "PENDING", approved: "APPROVED", rejected: "REJECTED" };

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminKycPage({ searchParams }: Props) {
  await requireRole("ADMIN", "/admin/kyc");
  const a = t.admin;
  const ak = a.kyc;
  const k = t.kyc;
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS ? sp.status : "pending";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);

  const where: Prisma.KycWhereInput = {
    status: STATUS[status],
    ...(q && {
      OR: [
        { legalName: { contains: q, mode: "insensitive" } },
        { idNumber: { contains: q.replace(/[\s-]/g, "").toUpperCase() } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { user: { vendor: { displayName: { contains: q, mode: "insensitive" } } } },
      ],
    }),
  };
  const [checks, total, counts] = await Promise.all([
    prisma.kyc.findMany({
      where,
      // Oldest first, so nobody waits longest.
      orderBy: { submittedAt: status === "pending" ? "asc" : "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: {
        documents: { orderBy: { type: "asc" } },
        user: { select: { name: true, email: true, phone: true, role: true, vendor: { select: { displayName: true, kind: true, providerType: true } } } },
      },
    }),
    prisma.kyc.count({ where }),
    prisma.kyc.groupBy({ by: ["status"], _count: true }),
  ]);

  // One ID on several accounts is a warning sign worth checking by hand.
  const duplicates = checks.length
    ? await prisma.kyc.findMany({
        where: { OR: checks.map((c) => ({ idType: c.idType, idNumber: c.idNumber, NOT: { id: c.id } })) },
        select: { idType: true, idNumber: true, user: { select: { name: true, email: true, phone: true } } },
      })
    : [];
  const today = todayInPakistan();

  return (
    <AdminShell active="kyc">
      <FilterChips
        base="/admin/kyc"
        current={status}
        q={q}
        options={Object.keys(STATUS).map((key) => ({
          value: key,
          label: ak.statuses[key as keyof typeof ak.statuses],
          count: counts.find((c) => c.status === STATUS[key])?._count ?? 0,
        }))}
      />
      <AdminSearch base="/admin/kyc" status={status} q={q} />
      {checks.length === 0 && <p className="py-12 text-center text-muted">{a.empty}</p>}
      <ul className="space-y-3">
        {checks.map((kyc) => {
          const dupes = duplicates.filter((d) => d.idType === kyc.idType && d.idNumber === kyc.idNumber);
          const vendor = kyc.user.vendor;
          return (
            <li key={kyc.id} className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{kyc.legalName}</p>
                  <p className="text-sm text-muted">
                    {ak.account}: {kyc.user.name} · {a.roles[kyc.user.role]}
                    {vendor && ` · ${vendor.displayName} (${providerLabel(vendor.kind, vendor.providerType)})`}
                  </p>
                  <p className="text-sm text-muted">{[kyc.user.email, kyc.user.phone].filter(Boolean).join(" · ")}</p>
                </div>
                <p className="text-xs text-muted">{ak.submitted} {formatDate(kyc.submittedAt)}</p>
              </div>

              <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[160px_1fr]">
                <dt className="text-muted">{k.idTypes[kyc.idType]}</dt>
                <dd className="font-mono">{formatIdNumber(kyc.idType, kyc.idNumber)}</dd>
                <dt className="text-muted">{k.nationality}</dt>
                <dd>{kyc.nationality}</dd>
                <dt className="text-muted">{k.dateOfBirth}</dt>
                <dd>{ak.dob(formatDate(kyc.dateOfBirth), ageOn(toDateString(kyc.dateOfBirth), today))}</dd>
                {kyc.businessLegalName && (
                  <>
                    <dt className="text-muted">{ak.business}</dt>
                    <dd>{kyc.businessLegalName}</dd>
                    <dt className="text-muted">{ak.registration}</dt>
                    <dd className="font-mono">{kyc.registrationNumber}</dd>
                    <dt className="text-muted">{ak.license}</dt>
                    <dd className="font-mono">{kyc.tourismLicenseNumber ?? "-"}</dd>
                    <dt className="text-muted">{ak.address}</dt>
                    <dd>{kyc.businessAddress}</dd>
                  </>
                )}
              </dl>

              {dupes.length > 0 && (
                <p className="mt-2 rounded bg-red-50 p-2 text-sm text-danger">
                  {ak.duplicate(dupes.map((d) => d.user.email ?? d.user.phone ?? d.user.name).join(", "))}
                </p>
              )}
              {kyc.note && <p className="mt-2 text-sm text-danger">{kyc.note}</p>}

              <ul className="mt-3 flex flex-wrap gap-3 text-sm">
                {kyc.documents.length === 0 && <li className="text-muted">{ak.sampleNoDocs}</li>}
                {kyc.documents.map((doc) => (
                  <li key={doc.id}>
                    <Link href={`/admin/kyc-documents/${doc.id}`} target="_blank" className="font-semibold text-accent hover:underline">
                      {a.viewDoc}: {k.docs[doc.type]}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex flex-wrap items-start gap-3">
                {status !== "approved" && (
                  <ActionButton action={approveKyc.bind(null, kyc.id)} variant="primary">
                    {status === "rejected" ? a.reinstate : a.approve}
                  </ActionButton>
                )}
                {status !== "rejected" && (
                  <ActionForm action={rejectKyc.bind(null, kyc.id)} className="flex-1 basis-60 space-y-2">
                    <TextInput name="reason" label={a.reason} maxLength={500} mark="required" />
                    <SubmitButton variant="secondary">{status === "pending" ? a.reject : a.suspend}</SubmitButton>
                  </ActionForm>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/kyc?${new URLSearchParams({ status, q, page: String(p) })}`}
      />
    </AdminShell>
  );
}
