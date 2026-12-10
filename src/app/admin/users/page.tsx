import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { setUserRole, unlockUser } from "@/actions/admin";
import { AdminSearch, AdminShell, FilterChips } from "@/components/admin-shell";
import { ActionButton, ActionForm, SubmitButton } from "@/components/form";
import { Pagination } from "@/components/pagination";
import { inputClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { ASSIGNABLE_ROLES, can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.users, robots: { index: false } };

const PAGE_SIZE = 50;
const headClass = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500";
const FILTERS = ["all", "staff", "locked", "unverified"] as const;
type Filter = (typeof FILTERS)[number];

type Props = { searchParams: Promise<{ q?: string; page?: string; status?: string }> };

function filterWhere(filter: Filter, now: Date): Prisma.UserWhereInput {
  if (filter === "staff") return { role: { in: ["MODERATOR", "ADMIN"] } };
  if (filter === "locked") return { lockedUntil: { gt: now } };
  if (filter === "unverified") return { emailVerifiedAt: null };
  return {};
}

export default async function AdminUsersPage({ searchParams }: Props) {
  const me = await requirePermission("users.view", "/admin/users");
  const canManage = can(me.role, "users.manageRoles");
  const a = t.admin;
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const filter: Filter = FILTERS.find((f) => f === sp.status) ?? "all";
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);
  const now = new Date();
  // Prisma sends search text as a bound parameter, never as part of the SQL.
  const where: Prisma.UserWhereInput = {
    AND: [
      filterWhere(filter, now),
      q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] } : {},
    ],
  };
  const [users, total] = await Promise.all([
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
        kyc: { select: { status: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return (
    <AdminShell active="users">
      <AdminSearch base="/admin/users" status={filter} q={q} />
      <FilterChips
        base="/admin/users"
        current={filter}
        q={q}
        options={FILTERS.map((value) => ({ value, label: a.users.filters[value] }))}
      />
      <div className="overflow-x-auto border border-gray-300 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className={headClass}>{t.auth.name}</th>
              <th className={headClass}>{a.users.status}</th>
              <th className={`${headClass} w-56`}>{a.users.role}</th>
              <th className={`${headClass} hidden w-32 md:table-cell`}>{a.users.lastSeen}</th>
              <th className={`${headClass} hidden w-32 md:table-cell`}>{a.joined}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => {
              const locked = user.lockedUntil && user.lockedUntil > now;
              const editable = canManage && user.id !== me.id && user.role !== "VENDOR";
              return (
                <tr key={user.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {user.name}
                      {user.id === me.id && <span className="ml-2 text-xs text-muted">({a.users.you})</span>}
                    </p>
                    <p className="break-all text-xs text-muted">{user.email ?? user.phone}</p>
                  </td>
                  <td className="space-y-1 px-4 py-3 text-xs">
                    <p className={user.emailVerifiedAt ? "text-green-800" : "text-amber-800"}>
                      {user.emailVerifiedAt ? a.users.emailOk : a.users.emailPending}
                    </p>
                    <p className="text-muted">
                      {a.nav.kyc}: {user.kyc ? a.kyc.statuses[user.kyc.status.toLowerCase() as "pending" | "approved" | "rejected"] : "—"}
                    </p>
                    {locked && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-danger">{a.users.locked}</span>
                        {canManage && <ActionButton action={unlockUser.bind(null, user.id)}>{a.users.unlock}</ActionButton>}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {editable ? (
                      <ActionForm action={setUserRole.bind(null, user.id)} className="flex gap-2">
                        <select name="role" defaultValue={user.role} aria-label={a.users.changeRole} className={`${inputClass} py-1`}>
                          {ASSIGNABLE_ROLES.map((role) => (
                            <option key={role} value={role}>
                              {a.roles[role]}
                            </option>
                          ))}
                        </select>
                        <SubmitButton variant="secondary">{a.users.save}</SubmitButton>
                      </ActionForm>
                    ) : (
                      a.roles[user.role]
                    )}
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">{user.lastLoginAt ? formatDate(user.lastLoginAt) : a.users.never}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{formatDate(user.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/users?${new URLSearchParams({ q, status: filter, page: String(p) })}`}
      />
    </AdminShell>
  );
}
