import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { approveVendor, rejectVendor } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { Icon } from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { Badge, Callout, DefList, Panel, Person, TONE } from "@/components/admin-ui";
import { providerLabel } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.vendorAdmin.title, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function AdminVendorPage({ params }: Props) {
  const me = await requirePermission("vendors.manage", "/admin/vendors");
  const { id } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, suspendedAt: true, kyc: { select: { id: true, status: true } } } },
      documents: { where: { listingId: null }, orderBy: { createdAt: "desc" } },
      listings: { where: { status: { not: "CUSTOM" } }, orderBy: { updatedAt: "desc" }, take: 20, include: { category: true, location: true } },
      members: { where: { status: "ACTIVE" }, include: { member: { select: { id: true, displayName: true } } } },
      memberships: { where: { status: "ACTIVE" }, include: { company: { select: { id: true, displayName: true } } } },
      _count: { select: { listings: { where: { status: { not: "CUSTOM" } } } } },
    },
  });
  if (!vendor) notFound();

  const a = t.admin;
  const av = a.vendorAdmin;
  const s = vendor.verificationStatus;
  const kycApproved = vendor.user.kyc?.status === "APPROVED";
  const team = [
    ...vendor.members.map((m) => ({ id: m.id, vendorId: m.member.id, name: m.member.displayName, role: m.role })),
    ...vendor.memberships.map((m) => ({ id: m.id, vendorId: m.company.id, name: m.company.displayName, role: m.role })),
  ];

  return (
    <AdminShell
      active="vendors"
      title={vendor.displayName}
      back={{ href: "/admin/vendors", label: a.nav.vendors }}
      badge={<Badge tone={TONE.verification[s]}>{a.verification[s]}</Badge>}
      description={providerLabel(vendor.kind, vendor.providerType)}
      actions={
        <>
          {(s === "PENDING" || s === "APPROVED") && (
            <ActionDialog
              action={rejectVendor.bind(null, vendor.id)}
              variant="button"
              icon={s === "PENDING" ? "x" : "ban"}
              tone="danger"
              label={s === "PENDING" ? a.reject : a.suspend}
              title={s === "PENDING" ? av.rejectTitle : av.suspendTitle}
              body={av.rejectBody}
              reason
              success={av.rejected}
            />
          )}
          {(s === "PENDING" || s === "REJECTED") && kycApproved && (
            <ActionDialog
              action={approveVendor.bind(null, vendor.id)}
              variant="button"
              icon="check"
              tone="primary"
              label={s === "REJECTED" ? a.reinstate : a.approve}
              title={av.reinstateTitle}
              body={av.reinstateBody}
              success={av.approved}
            />
          )}
        </>
      }
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {vendor.verificationNote && <Callout tone="red">{vendor.verificationNote}</Callout>}
          {(s === "PENDING" || s === "UNSUBMITTED") && !kycApproved && (
            <Callout tone="amber" title={a.kyc.kycNotApproved}>
              {vendor.user.kyc && can(me.role, "kyc.review") && (
                <Link href={`/admin/kyc/${vendor.user.kyc.id}`} className="font-semibold underline">
                  {a.kyc.reviewKyc}
                </Link>
              )}
            </Callout>
          )}

          <Panel title={`${av.listings} (${vendor._count.listings})`} flush>
            {vendor.listings.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{a.dash.nothing}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {vendor.listings.map((l) => (
                  <li key={l.id}>
                    <Link href={`/admin/listings/${l.id}`} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{l.title}</p>
                        <p className="text-xs text-slate-500">
                          {t.categories[l.category.key].name} · {l.location.name}
                        </p>
                      </div>
                      <div className="flex flex-none items-center gap-3">
                        {l.startingPrice !== null && <span className="font-medium">{formatPrice(l.startingPrice)}</span>}
                        <Badge tone={TONE.listing[l.status]}>{a.listingStatus[l.status.toLowerCase() as keyof typeof a.listingStatus]}</Badge>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={av.documents} flush>
            {vendor.documents.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{a.noDocs}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {vendor.documents.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                    <span className="flex items-center gap-2 font-medium">
                      <Icon name="doc" className="h-4 w-4 text-slate-400" />
                      {t.wizard.docTypes[doc.type]}
                    </span>
                    {can(me.role, "kyc.review") ? (
                      <a href={`/admin/documents/${doc.id}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                        {a.viewDoc} <Icon name="external" className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="text-xs text-slate-500">{a.docKycOnly}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={av.team} flush>
            {team.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{av.noTeam}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {team.map((m) => (
                  <li key={m.id}>
                    <Link href={`/admin/vendors/${m.vendorId}`} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-slate-50">
                      <span className="font-medium">{m.name}</span>
                      <span className="text-xs text-slate-500">{t.accounts.memberRoles[m.role]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={a.ui.details}>
            <DefList
              items={[
                [av.type, providerLabel(vendor.kind, vendor.providerType)],
                [av.level, av.levels[vendor.level]],
                [a.phone, vendor.phone],
                [a.payout, vendor.payoutMethod ? `${t.wizard.payoutMethods[vendor.payoutMethod]} ${vendor.payoutAccount ?? ""}` : null],
                [av.responseTime, vendor.avgResponseMins !== null ? av.minutes(vendor.avgResponseMins) : null],
                [av.cancellation, `${Math.round(vendor.cancellationRate * 100)}%`],
                [a.joined, formatDate(vendor.createdAt)],
              ]}
            />
          </Panel>

          <Panel title={av.owner}>
            <Person
              name={vendor.user.name}
              href={can(me.role, "users.view") ? `/admin/users/${vendor.user.id}` : undefined}
              sub={vendor.user.email ?? vendor.user.phone}
            />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {vendor.user.suspendedAt && <Badge tone="red">{a.userAdmin.suspended}</Badge>}
              <span className="text-sm text-slate-500">{a.userAdmin.identity}:</span>
              {vendor.user.kyc ? (
                <Link href={`/admin/kyc/${vendor.user.kyc.id}`}>
                  <Badge tone={TONE.verification[vendor.user.kyc.status]}>{a.verification[vendor.user.kyc.status]}</Badge>
                </Link>
              ) : (
                <Badge>{a.verification.UNSUBMITTED}</Badge>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </AdminShell>
  );
}
