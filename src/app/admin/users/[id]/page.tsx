import type { Metadata } from "next";
import { requestTitle } from "@/lib/trip-request-queries";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteUser, reactivateUser, setUserRole, suspendUser, unlockUser, updateUser } from "@/actions/admin";
import { resetTwoFactorAction } from "@/actions/two-factor";
import { ActionDialog, QuickAction } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Avatar, Badge, Callout, DefList, Panel, TONE } from "@/components/admin-ui";
import { ActionForm, SubmitButton, TextInput } from "@/components/form";
import { inputClass } from "@/components/ui";
import { providerLabel } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { ASSIGNABLE_ROLES, can, isStaff } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";
import { requestState } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.admin.userAdmin.title, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

const CONTACT_BLOCKS_SHOWN = 20;

export default async function AdminUserPage({ params }: Props) {
  const me = await requirePermission("users.view", "/admin/users");
  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      kyc: { select: { id: true, status: true, submittedAt: true, note: true } },
      vendor: { select: { id: true, displayName: true, kind: true, providerType: true, verificationStatus: true, _count: { select: { listings: { where: { status: { not: "CUSTOM" } } } } } } },
      bookings: { orderBy: { createdAt: "desc" }, take: 8, include: { listing: { select: { title: true } } } },
      tripRequests: { orderBy: { createdAt: "desc" }, take: 5, include: { category: true, location: true } },
      contactBlocks: { orderBy: { createdAt: "desc" }, take: CONTACT_BLOCKS_SHOWN },
      _count: { select: { bookings: true, reviews: true, tripRequests: true, contactBlocks: true } },
    },
  });
  if (!user) notFound();

  const a = t.admin;
  const u = a.userAdmin;
  const canManage = can(me.role, "users.manage");
  const isMe = user.id === me.id;
  const protectedUser = isMe || user.role === "ADMIN" || !!user.deletedAt;
  const roleEditable = can(me.role, "users.manageRoles") && !isMe && user.role !== "VENDOR";
  const now = new Date();
  const locked = user.lockedUntil && user.lockedUntil > now;

  return (
    <AdminShell
      active="users"
      title={user.name}
      back={{ href: "/admin/users", label: a.nav.users }}
      badge={
        <>
          <Badge tone={TONE.role[user.role]}>{a.roles[user.role]}</Badge>
          {user.deletedAt ? <Badge tone="gray">{u.selfDeleted}</Badge> : user.suspendedAt ? <Badge tone="red">{u.suspended}</Badge> : <Badge tone="green">{u.active}</Badge>}
        </>
      }
      description={[user.email, user.phone].filter(Boolean).join(" · ")}
      actions={
        canManage &&
        !protectedUser && (
          <>
            {user.suspendedAt ? (
              <ActionDialog
                action={reactivateUser.bind(null, user.id)}
                variant="button"
                icon="undo"
                tone="primary"
                label={u.reactivate}
                title={u.reactivateTitle}
                body={u.reactivateBody}
                success={u.reactivated}
              />
            ) : (
              <ActionDialog
                action={suspendUser.bind(null, user.id)}
                variant="button"
                icon="ban"
                tone="danger"
                label={u.suspend}
                title={u.suspendTitle}
                body={u.suspendBody}
                reason
                success={u.suspendedDone}
              />
            )}
            <ActionDialog
              action={deleteUser.bind(null, user.id)}
              variant="button"
              icon="trash"
              tone="danger"
              label={a.ui.delete}
              title={u.deleteTitle}
              body={`${u.deleteBody} ${a.ui.cannotUndo}`}
              success={u.deleted}
              then="/admin/users"
            />
          </>
        )
      }
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {user.deletedAt && (
            <Callout tone="blue" title={u.selfDeleted}>
              {u.selfDeletedHint(formatDate(user.deletedAt))}
            </Callout>
          )}
          {user.suspendedAt && (
            <Callout tone="red" title={u.suspendedOn(formatDate(user.suspendedAt))}>
              {user.suspendedReason}
            </Callout>
          )}

          {canManage && !user.deletedAt ? (
            <Panel title={u.edit} description={u.editHint}>
              <div id="edit" className="scroll-mt-24">
                <ActionForm action={updateUser.bind(null, user.id)} className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <TextInput name="name" label={u.name} defaultValue={user.name} maxLength={80} required autoComplete="off" />
                  </div>
                  <TextInput name="email" type="email" label={u.email} defaultValue={user.email ?? ""} maxLength={191} autoComplete="off" />
                  <TextInput name="phone" type="tel" label={u.phone} defaultValue={user.phone ?? ""} maxLength={20} autoComplete="off" />
                  <div className="sm:col-span-2">
                    <SubmitButton>{a.users.save}</SubmitButton>
                  </div>
                </ActionForm>
              </div>
            </Panel>
          ) : (
            <Panel title={u.profile}>
              <DefList
                items={[
                  [u.name, user.name],
                  [u.email, user.email],
                  [u.phone, user.phone],
                ]}
              />
            </Panel>
          )}

          <Panel title={`${u.bookings} (${user._count.bookings})`} flush>
            {user.bookings.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{a.dash.nothing}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {user.bookings.map((b) => (
                  <li key={b.id}>
                    <Link href={`/admin/bookings/${b.id}`} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{b.listing.title}</p>
                        <p className="text-xs text-slate-500">{formatDate(b.startDate)}</p>
                      </div>
                      <div className="flex flex-none items-center gap-3">
                        <span className="font-medium">{formatPrice(b.totalPrice)}</span>
                        <Badge tone={TONE.booking[b.status]}>{t.booking.status[b.status]}</Badge>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={`${u.requests} (${user._count.tripRequests})`} flush>
            {user.tripRequests.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{a.dash.nothing}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {user.tripRequests.map((r) => {
                  const state = requestState(r, now);
                  return (
                    <li key={r.id}>
                      <Link href={`/admin/requests/${r.id}`} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-slate-50">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{requestTitle(r)}</p>
                          <p className="text-xs text-slate-500">{formatDate(r.startDate)}</p>
                        </div>
                        <Badge tone={TONE.request[state]}>{t.requests.states[state]}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title={`${u.contactTitle} (${user._count.contactBlocks})`} description={u.contactHint} flush>
            {user.contactBlocks.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{u.contactNone}</p>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {user.contactBlocks.map((b) => (
                    <li key={b.id} className="space-y-1 px-5 py-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="red">{u.contactKinds[b.kind]}</Badge>
                        <span className="font-medium text-slate-900">{u.contactPlaces[b.place]}</span>
                        <span className="text-xs text-slate-500">{formatDate(b.createdAt)}</span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {u.contactFound}: <span className="font-mono text-slate-800">{b.found}</span>
                      </p>
                      <p className="break-words text-slate-700">{b.excerpt}</p>
                    </li>
                  ))}
                </ul>
                {user._count.contactBlocks > user.contactBlocks.length && (
                  <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                    {u.contactShowing(user.contactBlocks.length, user._count.contactBlocks)}
                  </p>
                )}
              </>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={u.account}>
            <div className="mb-4 flex items-center gap-3">
              <Avatar name={user.name} size="h-12 w-12 text-sm" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{user.name}</p>
                <p className="text-xs text-slate-500">{a.joined} {formatDate(user.createdAt)}</p>
              </div>
            </div>
            <DefList
              items={[
                [u.email, user.email ? (user.emailVerifiedAt ? a.users.emailOk : a.users.emailPending) : null],
                [u.lastSignIn, user.lastLoginAt ? formatDate(user.lastLoginAt) : a.users.never],
                [u.bookings, user._count.bookings],
                [u.reviews, user._count.reviews],
              ]}
            />
            {locked && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <span>{u.unlockHint}</span>
                {canManage && <QuickAction action={unlockUser.bind(null, user.id)} variant="button" icon="unlock" label={a.users.unlock} />}
              </div>
            )}
          </Panel>

          <Panel title={u.roleTitle} description={u.roleHint}>
            {roleEditable ? (
              <ActionForm action={setUserRole.bind(null, user.id)} className="flex gap-2">
                <select name="role" defaultValue={user.role} aria-label={a.users.changeRole} className={inputClass}>
                  {ASSIGNABLE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {a.roles[role]}
                    </option>
                  ))}
                </select>
                <SubmitButton variant="secondary">{a.users.save}</SubmitButton>
              </ActionForm>
            ) : (
              <Badge tone={TONE.role[user.role]}>{a.roles[user.role]}</Badge>
            )}
          </Panel>

          {isStaff(user.role) && (
            <Panel title={t.twoFactor.resetTitle}>
              <div className="flex items-center justify-between gap-3">
                <Badge tone={user.totpEnabledAt ? "green" : "amber"}>{user.totpEnabledAt ? t.twoFactor.resetOn : t.twoFactor.resetOff}</Badge>
                {user.totpEnabledAt && can(me.role, "users.manageRoles") && !isMe && (
                  <ActionDialog
                    action={resetTwoFactorAction.bind(null, user.id)}
                    variant="button"
                    tone="danger"
                    icon="unlock"
                    label={t.twoFactor.resetButton}
                    title={t.twoFactor.resetButton}
                    body={t.twoFactor.resetConfirm}
                    success={t.twoFactor.resetDone}
                  />
                )}
              </div>
            </Panel>
          )}

          <Panel title={u.identity}>
            {user.kyc ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Badge tone={TONE.verification[user.kyc.status]}>{a.verification[user.kyc.status]}</Badge>
                  <p className="mt-1 text-xs text-slate-500">
                    {a.kyc.submitted} {formatDate(user.kyc.submittedAt)}
                  </p>
                </div>
                {can(me.role, "kyc.review") && (
                  <Link href={`/admin/kyc/${user.kyc.id}`} className="text-sm font-semibold text-accent hover:underline">
                    {a.ui.view}
                  </Link>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">{u.notSubmitted}</p>
            )}
          </Panel>

          {user.vendor && (
            <Panel title={u.vendorProfile}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{user.vendor.displayName}</p>
                  <p className="text-xs text-slate-500">
                    {providerLabel(user.vendor.kind, user.vendor.providerType)} · {t.seo.count(user.vendor._count.listings)}
                  </p>
                </div>
                {can(me.role, "vendors.manage") && (
                  <Link href={`/admin/vendors/${user.vendor.id}`} className="text-sm font-semibold text-accent hover:underline">
                    {a.ui.view}
                  </Link>
                )}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
