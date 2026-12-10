import type { Role } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "./db";

// Protected code re-reads the user from the database, so a role change takes
// effect immediately and does not wait for the session token to expire.
export async function getCurrentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return prisma.user.findUnique({ where: { id: session.user.id }, include: { vendor: true, kyc: { select: { status: true, note: true } } } });
}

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

export async function requireVendor(callbackUrl = "/vendor") {
  const user = await requireUser(callbackUrl);
  if (user.role !== "VENDOR" || !user.vendor) redirect("/become-a-vendor");
  return user.vendor;
}
