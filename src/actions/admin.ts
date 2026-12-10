"use server";

import type { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { refreshListingRating, refreshVendor } from "@/lib/metrics";
import { notify } from "@/lib/notifications";
import { ASSIGNABLE_ROLES } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

const a = t.admin;

async function notifyVendorAccount(vendorId: string, type: "vendorApproved" | "vendorRejected", params = {}) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId }, select: { userId: true } });
  if (vendor) await notify(vendor.userId, type, params, "/vendor");
}

function reasonFrom(fd: FormData) {
  return String(fd.get("reason") ?? "").trim().slice(0, 500);
}

export async function approveVendor(vendorId: string): Promise<FormState> {
  await requirePermission("vendors.manage", "/admin");
  // Identity is checked in the KYC queue, so a vendor can only be approved after it.
  const kyc = await prisma.kyc.findFirst({ where: { user: { vendor: { id: vendorId } } }, select: { status: true } });
  if (kyc?.status !== "APPROVED") return { error: a.kyc.kycNotApproved };
  const { count } = await prisma.vendor.updateMany({
    where: { id: vendorId, verificationStatus: { in: ["PENDING", "REJECTED"] } },
    data: { verificationStatus: "APPROVED", verificationNote: null },
  });
  if (!count) return { error: a.stale };
  await refreshVendor(vendorId); // sets level from NEW to VERIFIED
  await notifyVendorAccount(vendorId, "vendorApproved");
  revalidatePath("/", "layout");
  return {};
}

export async function rejectVendor(vendorId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requirePermission("vendors.manage", "/admin");
  const reason = reasonFrom(fd);
  if (!reason) return { fieldErrors: { reason: a.reasonRequired } };

  const { count } = await prisma.vendor.updateMany({
    where: { id: vendorId, verificationStatus: { in: ["PENDING", "APPROVED"] } },
    data: { verificationStatus: "REJECTED", verificationNote: reason, level: "NEW" },
  });
  if (!count) return { error: a.stale };
  await prisma.listing.updateMany({
    where: { vendorId, status: { in: ["PENDING", "LIVE"] } },
    data: { status: "DRAFT", rejectionReason: reason },
  });
  await notifyVendorAccount(vendorId, "vendorRejected", { reason });
  revalidatePath("/", "layout");
  return {};
}

export async function approveListing(listingId: string): Promise<FormState> {
  await requirePermission("listings.review", "/admin");
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, include: { vendor: true } });
  if (!listing || listing.status !== "PENDING") return { error: a.stale };
  if (listing.vendor.verificationStatus !== "APPROVED") return { error: a.vendorNotApproved };

  const { count } = await prisma.listing.updateMany({
    where: { id: listingId, status: "PENDING" },
    data: { status: "LIVE", rejectionReason: null },
  });
  if (!count) return { error: a.stale };
  await refreshVendor(listing.vendorId); // computes the new listing's rank
  await notify(listing.vendor.userId, "listingApproved", { listing: listing.title }, "/vendor/listings?tab=live");
  revalidatePath("/", "layout");
  return {};
}

export async function rejectListing(listingId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requirePermission("listings.review", "/admin");
  const reason = reasonFrom(fd);
  if (!reason) return { fieldErrors: { reason: a.reasonRequired } };

  const { count } = await prisma.listing.updateMany({
    where: { id: listingId, status: { in: ["PENDING", "LIVE"] } },
    data: { status: "DRAFT", rejectionReason: reason },
  });
  if (!count) return { error: a.stale };
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, include: { vendor: true } });
  if (listing) await notify(listing.vendor.userId, "listingRejected", { listing: listing.title, reason }, "/vendor/listings?tab=changes");
  revalidatePath("/", "layout");
  return {};
}

export async function setReviewHidden(reviewId: string, hidden: boolean): Promise<FormState> {
  await requirePermission("reviews.moderate", "/admin/reviews");
  const review = await prisma.review.update({ where: { id: reviewId }, data: { hidden }, select: { listingId: true } });
  await refreshListingRating(review.listingId);
  revalidatePath("/", "layout");
  return {};
}

// Changes a person's role between tourist, moderator and admin. Vendor accounts keep
// their role, because it comes with a business profile. Admins cannot change their own
// role, and the last admin cannot be removed, so the site always has someone in charge.
export async function setUserRole(userId: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePermission("users.manageRoles", "/admin/users");
  const role = String(fd.get("role") ?? "") as Role;
  if (!ASSIGNABLE_ROLES.includes(role)) return { error: a.users.badRole };
  if (userId === me.id) return { error: a.users.notYourself };

  const result = await prisma.$transaction(async (tx) => {
    // Lock the admin rows, so two admins demoting each other at once cannot both succeed.
    await tx.$queryRaw`SELECT id FROM \`User\` WHERE role = 'ADMIN' FOR UPDATE`;
    const target = await tx.user.findUnique({ where: { id: userId }, select: { role: true, name: true } });
    if (!target) return "stale" as const;
    if (target.role === "VENDOR") return "vendor" as const;
    if (target.role === role) return "same" as const;
    if (target.role === "ADMIN") {
      const admins = await tx.user.count({ where: { role: "ADMIN" } });
      if (admins <= 1) return "lastAdmin" as const;
    }
    await tx.user.update({ where: { id: userId }, data: { role } });
    return "ok" as const;
  });

  if (result === "stale") return { error: a.stale };
  if (result === "vendor") return { error: a.users.vendorRole };
  if (result === "lastAdmin") return { error: a.users.lastAdmin };
  if (result === "ok") await notify(userId, "roleChanged", { name: a.roles[role] }, "/account");
  revalidatePath("/admin/users");
  return { notice: a.users.roleSaved };
}

// Lifts a lock from too many wrong passwords before the 15 minutes are up.
export async function unlockUser(userId: string): Promise<FormState> {
  await requirePermission("users.manageRoles", "/admin/users");
  await prisma.user.updateMany({ where: { id: userId }, data: { failedLogins: 0, lockedUntil: null } });
  revalidatePath("/admin/users");
  return {};
}
