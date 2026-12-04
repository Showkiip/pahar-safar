import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { AdminSearch, AdminShell } from "@/components/admin-shell";
import { Pagination } from "@/components/pagination";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.users, robots: { index: false } };

const PAGE_SIZE = 50;
const headClass = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500";

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function AdminUsersPage({ searchParams }: Props) {
  await requireRole("ADMIN", "/admin/users");
  const a = t.admin;
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);
  const where: Prisma.UserWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q } },
        ],
      }
    : {};
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
    }),
    prisma.user.count({ where }),
  ]);

  return (
    <AdminShell active="users">
      <AdminSearch base="/admin/users" q={q} />
      <div className="overflow-hidden border border-gray-300 bg-white">
        <table className="w-full table-fixed text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className={headClass}>{t.auth.name}</th>
              <th className={`${headClass} hidden sm:table-cell`}>{t.auth.identifier}</th>
              <th className={`${headClass} w-24`}>{a.users.role}</th>
              <th className={`${headClass} hidden w-32 md:table-cell`}>{a.joined}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => (
              <tr key={user.id}>
                <td className="truncate px-4 py-3">{user.name}</td>
                <td className="hidden truncate px-4 py-3 sm:table-cell">{user.email ?? user.phone}</td>
                <td className="px-4 py-3">{a.roles[user.role]}</td>
                <td className="hidden px-4 py-3 md:table-cell">{formatDate(user.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/users?${new URLSearchParams({ q, page: String(p) })}`}
      />
    </AdminShell>
  );
}
