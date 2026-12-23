import type { Role } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";
import { prisma } from "./db";
import { can, type Permission } from "./permissions";

// The one place that decides who is signed in. Protected code re-reads the user from
// the database, so a role change or a locked account takes effect at once and does not
// wait for the session cookie to expire. Cached per request, so pages and the header
// share one read.
export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { vendor: true, kyc: { select: { status: true, note: true } } },
  });
  if (!user || user.suspendedAt) return null;
  // A password change, a reset or "sign out of all devices" ends every session started before it.
  const validAfter = Math.max(user.passwordChangedAt?.getTime() ?? 0, user.sessionsRevokedAt?.getTime() ?? 0);
  if (session.authAt < validAfter) return null;
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser(callbackUrl = "/") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return user;
}

export async function requireRole(role: Role, callbackUrl = "/") {
  const user = await requireUser(callbackUrl);
  if (user.role !== role) notFound();
  return user;
}

// Staff pages answer "not found" to everyone without the permission, so the admin
// area does not reveal what exists.
export async function requirePermission(permission: Permission, callbackUrl = "/admin") {
  const user = await requireUser(callbackUrl);
  if (!can(user.role, permission)) notFound();
  return user;
}

export async function requireVendor(callbackUrl = "/vendor") {
  const user = await requireUser(callbackUrl);
  if (user.role !== "VENDOR" || !user.vendor) redirect("/become-a-vendor");
  return user.vendor;
}
