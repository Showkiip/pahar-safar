import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { approveKyc, rejectKyc } from "@/actions/kyc";
import { ActionDialog } from "@/components/admin-actions";
import { Icon } from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { Badge, Callout, DefList, Panel, Person, TONE } from "@/components/admin-ui";
import { ageOn, formatIdNumber, providerLabel } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { formatDate, toDateString, todayInPakistan } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.kycAdmin.title, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function AdminKycDetailPage({ params }: Props) {
  const me = await requirePermission("kyc.review", "/admin/kyc");
  const { id } = await params;
  const kyc = await prisma.kyc.findUnique({
    where: { id },
    include: {
      documents: { orderBy: { type: "asc" } },
      user: { select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true, vendor: { select: { id: true, displayName: true, kind: true, providerType: true } } } },
    },
  });
  if (!kyc) notFound();

  const duplicates = await prisma.kyc.findMany({
    where: { idType: kyc.idType, idNumber: kyc.idNumber, NOT: { id: kyc.id } },
    select: { id: true, user: { select: { name: true, email: true, phone: true } } },
  });

  const a = t.admin;
  const ak = a.kycAdmin;
  const k = t.kyc;
  const vendor = kyc.user.vendor;

  return (
    <AdminShell
      active="kyc"
      title={kyc.legalName}
      back={{ href: "/admin/kyc", label: a.nav.kyc }}
      badge={<Badge tone={TONE.verification[kyc.status]}>{a.verification[kyc.status]}</Badge>}
      description={`${a.kyc.submitted} ${formatDate(kyc.submittedAt)}${kyc.reviewedAt ? ` · ${ak.reviewed} ${formatDate(kyc.reviewedAt)}` : ""}`}
      actions={
        <>
          {kyc.status !== "REJECTED" && (
            <ActionDialog
              action={rejectKyc.bind(null, kyc.id)}
              variant="button"
              icon="x"
              tone="danger"
              label={kyc.status === "PENDING" ? a.reject : a.suspend}
              title={ak.rejectTitle}
              body={ak.rejectBody}
              reason
              success={ak.rejected}
            />
          )}
          {kyc.status !== "APPROVED" && (
            <ActionDialog
              action={approveKyc.bind(null, kyc.id)}
              variant="button"
              icon="check"
              tone="primary"
              label={kyc.status === "REJECTED" ? a.reinstate : a.approve}
              title={ak.approveTitle}
              body={ak.approveBody}
              success={ak.approved}
            />
          )}
        </>
      }
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {duplicates.length > 0 && (
            <Callout tone="red" title={ak.duplicateTitle}>
              <ul className="mt-1 space-y-0.5">
                {duplicates.map((d) => (
                  <li key={d.id}>
                    <Link href={`/admin/kyc/${d.id}`} className="font-medium underline">
                      {d.user.name}
                    </Link>{" "}
                    {d.user.email ?? d.user.phone}
                  </li>
                ))}
              </ul>
            </Callout>
          )}
          {kyc.note && <Callout tone="amber">{kyc.note}</Callout>}

          <Panel title={ak.documents}>
            {kyc.documents.length === 0 ? (
              <p className="text-sm text-slate-500">{a.kyc.sampleNoDocs}</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {kyc.documents.map((doc) => {
                  const href = `/admin/kyc-documents/${doc.id}`;
                  return (
                    <figure key={doc.id} className="overflow-hidden rounded-lg border border-slate-200">
                      <a href={href} target="_blank" rel="noopener" className="block bg-slate-50">
                        {doc.contentType.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element -- private file served by an authenticated route
                          <img src={href} alt={k.docs[doc.type]} className="h-56 w-full object-contain" />
                        ) : (
                          <span className="flex h-56 flex-col items-center justify-center gap-2 text-slate-500">
                            <Icon name="doc" className="h-10 w-10" />
                            {ak.pdf}
                          </span>
                        )}
                      </a>
                      <figcaption className="flex items-center justify-between border-t border-slate-200 px-3 py-2 text-sm">
                        <span className="font-medium">{k.docs[doc.type]}</span>
                        <a href={href} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                          {ak.openFull} <Icon name="external" className="h-3.5 w-3.5" />
                        </a>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={ak.person}>
            <DefList
              items={[
                [a.userAdmin.name, kyc.legalName],
                [k.idTypes[kyc.idType], <span key="id" className="font-mono">{formatIdNumber(kyc.idType, kyc.idNumber)}</span>],
                [k.nationality, kyc.nationality],
                [k.dateOfBirth, a.kyc.dob(formatDate(kyc.dateOfBirth), ageOn(toDateString(kyc.dateOfBirth), todayInPakistan()))],
              ]}
            />
          </Panel>

          {kyc.businessLegalName && (
            <Panel title={a.kyc.business}>
              <DefList
                items={[
                  [a.kyc.business, kyc.businessLegalName],
                  [a.kyc.registration, <span key="reg" className="font-mono">{kyc.registrationNumber}</span>],
                  [a.kyc.license, kyc.tourismLicenseNumber ? <span className="font-mono">{kyc.tourismLicenseNumber}</span> : null],
                  [a.kyc.address, kyc.businessAddress],
                ]}
              />
            </Panel>
          )}

          <Panel title={a.kyc.account}>
            <Person
              name={kyc.user.name}
              href={can(me.role, "users.view") ? `/admin/users/${kyc.user.id}` : undefined}
              sub={kyc.user.email ?? kyc.user.phone}
            />
            <div className="mt-4">
              <DefList
                items={[
                  [a.users.role, a.roles[kyc.user.role]],
                  [a.joined, formatDate(kyc.user.createdAt)],
                  ...(vendor
                    ? ([[a.vendorLabel, `${vendor.displayName} · ${providerLabel(vendor.kind, vendor.providerType)}`]] as [string, string][])
                    : []),
                ]}
              />
            </div>
          </Panel>
        </div>
      </div>
    </AdminShell>
  );
}
