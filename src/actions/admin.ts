"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { refreshListingRating, refreshVendor } from "@/lib/metrics";
import { notify } from "@/lib/notifications";
import { requireRole } from "@/lib/session";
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
  await requireRole("ADMIN", "/admin");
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
  await requireRole("ADMIN", "/admin");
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
  await requireRole("ADMIN", "/admin");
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
  await requireRole("ADMIN", "/admin");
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
  await requireRole("ADMIN", "/admin/reviews");
  const review = await prisma.review.update({ where: { id: reviewId }, data: { hidden }, select: { listingId: true } });
  await refreshListingRating(review.listingId);
  revalidatePath("/", "layout");
  return {};
}
