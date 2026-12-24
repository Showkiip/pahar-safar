import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { deleteUser, reactivateUser, suspendUser, unlockUser } from "@/actions/admin";
import { ActionDialog, QuickAction } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DataTable, IconLink, listParams, Person, RowActions, TableToolbar, TablePager, Td, Th, TONE, Tr } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.users, robots: { index: false } };

const PAGE_SIZE = 25;
const FILTERS = ["all", "tourists", "vendors", "staff", "suspended", "locked", "unverified"] as const;
type Filter = (typeof FILTERS)[number];

type Props = { searchParams: Promise<{ q?: string; page?: string; status?: string }> };

function filterWhere(filter: Filter, now: Date): Prisma.UserWhereInput {
  if (filter === "tourists") return { role: "TOURIST" };
  if (filter === "vendors") return { role: "VENDOR" };
  if (filter === "staff") return { role: { in: ["MODERATOR", "ADMIN"] } };
  if (filter === "suspended") return { suspendedAt: { not: null } };
  if (filter === "locked") return { lockedUntil: { gt: now } };
  if (filter === "unverified") return { emailVerifiedAt: null, email: { not: null } };
  return {};
}

export default async function AdminUsersPage({ searchParams }: Props) {
  const me = await requirePermission("users.view", "/admin/users");
  const canManage = can(me.role, "users.manage");
  const a = t.admin;
  const u = a.userAdmin;
  const sp = await searchParams;
  const { q, page } = listParams(sp);
  const filter: Filter = FILTERS.find((f) => f === sp.status) ?? "all";
  const now = new Date();
  // Prisma sends search text as a bound parameter, never as part of the SQL.
  const search: Prisma.UserWhereInput = q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] } : {};
  const where: Prisma.UserWhereInput = { AND: [filterWhere(filter, now), search] };

  const [users, total, ...counts] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
        emailVerifiedAt: true,
        lockedUntil: true,
        lastLoginAt: true,
        suspendedAt: true,
        deletedAt: true,
        kyc: { select: { status: true } },
        _count: { select: { contactBlocks: true } },
      },
    }),
    prisma.user.count({ where }),
    ...FILTERS.map((f) => prisma.user.count({ where: { AND: [filterWhere(f, now), search] } })),
  ]);

  return (
    <AdminShell active="users">
      <DataTable
        empty={users.length === 0}
        toolbar={
          <TableToolbar
            base="/admin/users"
            current={filter}
            q={q}
            placeholder={a.users.searchPlaceholder}
            tabs={FILTERS.map((value, i) => ({ value, label: a.users.filters[value], count: counts[i] }))}
          />
        }
        head={
          <>
            <Th>{t.auth.name}</Th>
            <Th>{a.users.role}</Th>
            <Th>{a.users.status}</Th>
            <Th>{a.users.identity}</Th>
            <Th>{a.users.lastSeen}</Th>
            <Th>{a.joined}</Th>
            <Th align="right">{a.ui.actions}</Th>
          </>
        }
        footer={
          <TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/users?${new URLSearchParams({ q, status: filter, page: String(p) })}`} />
        }
      >
        {users.map((user) => {
          const locked = user.lockedUntil && user.lockedUntil > now;
          const isMe = user.id === me.id;
          const protectedRow = isMe || user.role === "ADMIN" || !!user.deletedAt;
          return (
            <Tr key={user.id}>
              <Td>
                <Person
                  name={user.name}
                  href={`/admin/users/${user.id}`}
                  sub={
                    <>
                      {user.email ?? user.phone}
                      {isMe && ` · ${a.users.you}`}
                    </>
                  }
                />
              </Td>
              <Td>
                <Badge tone={TONE.role[user.role]}>{a.roles[user.role]}</Badge>
              </Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  {user.deletedAt ? <Badge tone="gray">{u.selfDeleted}</Badge> : user.suspendedAt ? <Badge tone="red">{u.suspended}</Badge> : <Badge tone="green">{u.active}</Badge>}
                  {locked && <Badge tone="amber">{a.users.locked}</Badge>}
                  {user.email && !user.emailVerifiedAt && <Badge tone="gray">{a.users.emailPending}</Badge>}
                  {user._count.contactBlocks > 0 && <Badge tone="red">{u.contactBadge(user._count.contactBlocks)}</Badge>}
                </div>
              </Td>
              <Td>
                {user.kyc ? (
                  <Badge tone={TONE.verification[user.kyc.status]}>{a.verification[user.kyc.status]}</Badge>
                ) : (
                  <span className="text-slate-400">{u.notSubmitted}</span>
                )}
              </Td>
              <Td className="whitespace-nowrap">{user.lastLoginAt ? formatDate(user.lastLoginAt) : <span className="text-slate-400">{a.users.never}</span>}</Td>
              <Td className="whitespace-nowrap">{formatDate(user.createdAt)}</Td>
              <Td align="right">
                <RowActions>
                  <IconLink href={`/admin/users/${user.id}`} icon="view" label={a.ui.view} />
                  {canManage && !user.deletedAt && <IconLink href={`/admin/users/${user.id}#edit`} icon="edit" label={a.ui.edit} />}
                  {canManage && locked && <QuickAction action={unlockUser.bind(null, user.id)} icon="unlock" label={a.users.unlock} />}
                  {canManage && !protectedRow && user.suspendedAt && (
                    <ActionDialog action={reactivateUser.bind(null, user.id)} icon="undo" tone="primary" label={u.reactivate} title={u.reactivateTitle} body={u.reactivateBody} success={u.reactivated} />
                  )}
                  {canManage && !protectedRow && !user.suspendedAt && (
                    <ActionDialog action={suspendUser.bind(null, user.id)} icon="ban" tone="danger" label={u.suspend} title={u.suspendTitle} body={u.suspendBody} reason success={u.suspendedDone} />
                  )}
                  {canManage && !protectedRow && (
                    <ActionDialog
                      action={deleteUser.bind(null, user.id)}
                      icon="trash"
                      tone="danger"
                      label={a.ui.delete}
                      title={u.deleteTitle}
                      body={`${u.deleteBody} ${a.ui.cannotUndo}`}
                      success={u.deleted}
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
