import type { Role } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";
import { prisma } from "./db";
import { can, isStaff, type Permission } from "./permissions";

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
  if (!user || user.suspendedAt || user.deletedAt) return null;
  // A password change, a reset or "sign out of all devices" ends every session started before it.
  const validAfter = Math.max(user.passwordChangedAt?.getTime() ?? 0, user.sessionsRevokedAt?.getTime() ?? 0);
  if (session.authAt < validAfter) return null;
  // Staff powers need two-step sign-in: set up, and passed in this session. Until then the
  // person is treated as a traveller everywhere (pages, actions, file links), and the
  // admin area sends them to set it up. `staffRole` keeps their real role for that page.
  const result: typeof user & TwoFactorState = user;
  if (isStaff(user.role) && !(user.totpEnabledAt && session.mfa)) {
    return { ...result, role: "TOURIST" as Role, staffRole: user.role, twoFactorPending: true };
  }
  return result;
});

// Where staff set up (or finish) two-step sign-in.
export const TWO_FACTOR_PATH = "/account/two-factor";

// Set only for staff who still need two-step sign-in (see getCurrentUser).
type TwoFactorState = { staffRole?: Role; twoFactorPending?: boolean };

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
