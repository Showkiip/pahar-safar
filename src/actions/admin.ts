"use server";

import { Prisma, type Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { publishWaitingListings } from "@/lib/listing-publish";
import type { FormState } from "@/lib/form";
import { normalizePhone } from "@/lib/format";
import { refreshListingRating, refreshVendor } from "@/lib/metrics";
import { notify } from "@/lib/notifications";
import { accountKey } from "@/lib/login-lock";
import { ASSIGNABLE_ROLES } from "@/lib/permissions";
import { clearRateLimit } from "@/lib/rate-limit";
import { resolveDisputeFor } from "@/lib/dispute-service";
import { resolveReportFor } from "@/lib/report-service";
import { requirePermission } from "@/lib/session";
import { deletePrivateDocument, deletePublicFile } from "@/lib/storage";
import { t } from "@/lib/strings";
import { tripLabel } from "@/lib/trip-request-queries";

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
  // Listings need no staff check: the ones published while waiting go live now.
  await publishWaitingListings(vendorId);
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
    data: { status: "LIVE", rejectionReason: null, publishedAt: listing.publishedAt ?? new Date() },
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

// Lifts the account-wide lock from too many wrong passwords, and clears its counter so
// the next slip does not lock it again. A pause for one address ends on its own after
// 15 minutes, or at once when the owner resets their password.
export async function unlockUser(userId: string): Promise<FormState> {
  await requirePermission("users.manageRoles", "/admin/users");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordChangedAt: true } });
  await prisma.user.updateMany({ where: { id: userId }, data: { failedLogins: 0, lockedUntil: null } });
  if (user) await clearRateLimit(accountKey(userId, user.passwordChangedAt));
  revalidatePath("/admin/users");
  return {};
}

const PERSON_NAME = /^[\p{L} .'-]{2,80}$/u;
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

// A row still referenced by bookings, reviews or offers cannot be deleted. MySQL says
// so with a foreign key error, which is the one source of truth for "has history".
function isForeignKeyError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003";
}

// Edits a person's name, email and phone. A new email has to be confirmed again.
export async function updateUser(userId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requirePermission("users.manage", "/admin/users");
  const u = a.userAdmin;
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  const emailRaw = String(fd.get("email") ?? "").trim().toLowerCase();
  const phoneRaw = String(fd.get("phone") ?? "").trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  const email = emailRaw || null;

  const fieldErrors: Record<string, string> = {};
  if (!PERSON_NAME.test(name)) fieldErrors.name = t.auth.errors.name;
  if (email && (!EMAIL.test(email) || email.length > 191)) fieldErrors.email = t.auth.errors.email;
  if (phoneRaw && !phone) fieldErrors.phone = t.auth.errors.phone;
  if (!email && !phone) fieldErrors.email = u.needContact;
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const current = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!current) return { error: a.stale };
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { name, email, phone, ...(email !== current.email && { emailVerifiedAt: null }) },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = String(error.meta?.target ?? "");
      return { fieldErrors: target.includes("phone") ? { phone: u.phoneTaken } : { email: u.emailTaken } };
    }
    throw error;
  }
  revalidatePath("/admin/users", "layout");
  return { notice: u.saved };
}

// Checks shared by suspend and delete: never yourself, and never an admin, so the site
// cannot lose its admins by accident. Demote an admin first.
async function guardTarget(meId: string, userId: string) {
  if (meId === userId) return { error: a.userAdmin.notYourself };
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, deletedAt: true, vendor: { select: { id: true } } } });
  if (!target) return { error: a.stale };
  if (target.deletedAt) return { error: a.userAdmin.isDeleted };
  if (target.role === "ADMIN") return { error: a.userAdmin.notAdmins };
  return { target };
}

export async function suspendUser(userId: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePermission("users.manage", "/admin/users");
  const reason = reasonFrom(fd);
  if (!reason) return { fieldErrors: { reason: a.reasonRequired } };
  const guard = await guardTarget(me.id, userId);
  if (!guard.target) return { error: guard.error };

  const now = new Date();
  const { count } = await prisma.user.updateMany({
    where: { id: userId, suspendedAt: null },
    // Revoking sessions signs them out on their next request.
    data: { suspendedAt: now, suspendedReason: reason, sessionsRevokedAt: now },
  });
  if (!count) return { error: a.stale };
  const vendorId = guard.target.vendor?.id;
  if (vendorId) {
    await prisma.listing.updateMany({ where: { vendorId, status: { in: ["PENDING", "LIVE"] } }, data: { status: "DRAFT", rejectionReason: reason } });
    await refreshVendor(vendorId);
  }
  await notify(userId, "accountSuspended", { reason }, "/login");
  revalidatePath("/", "layout");
  return {};
}

export async function reactivateUser(userId: string): Promise<FormState> {
  await requirePermission("users.manage", "/admin/users");
  const { count } = await prisma.user.updateMany({
    where: { id: userId, suspendedAt: { not: null } },
    data: { suspendedAt: null, suspendedReason: null, failedLogins: 0, lockedUntil: null },
  });
  if (!count) return { error: a.stale };
  revalidatePath("/admin/users", "layout");
  return {};
}

// Deletes an account with no history. Anyone with bookings, reviews or offers that were
// booked is refused, because those records belong to other people too.
export async function deleteUser(userId: string): Promise<FormState> {
  const me = await requirePermission("users.manage", "/admin/users");
  const guard = await guardTarget(me.id, userId);
  if (!guard.target) return { error: guard.error };

  const [kycDocs, vendorDocs, listings] = await Promise.all([
    prisma.kycDocument.findMany({ where: { kyc: { userId } }, select: { storageKey: true } }),
    prisma.vendorDocument.findMany({ where: { vendor: { userId } }, select: { storageKey: true } }),
    prisma.listing.findMany({ where: { vendor: { userId } }, select: { photos: true } }),
  ]);
  try {
    await prisma.user.delete({ where: { id: userId } });
  } catch (error) {
    if (isForeignKeyError(error)) return { error: a.userAdmin.hasHistory };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return { error: a.stale };
    throw error;
  }
  // Files go only after the rows are gone, so a refused delete keeps them.
  await Promise.all([
    ...kycDocs.map((d) => deletePrivateDocument(d.storageKey)),
    ...vendorDocs.map((d) => deletePrivateDocument(d.storageKey)),
    ...listings.flatMap((l) => l.photos.map(deletePublicFile)),
  ]);
  revalidatePath("/", "layout");
  return {};
}

export async function deleteListing(listingId: string): Promise<FormState> {
  await requirePermission("records.delete", "/admin/listings");
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { vendorId: true, photos: true, documents: { select: { storageKey: true } } },
  });
  if (!listing) return { error: a.stale };
  try {
    await prisma.listing.delete({ where: { id: listingId } });
  } catch (error) {
    if (isForeignKeyError(error)) return { error: a.listingAdmin.hasHistory };
    throw error;
  }
  await Promise.all([...listing.photos.map(deletePublicFile), ...listing.documents.map((d) => deletePrivateDocument(d.storageKey))]);
  await refreshVendor(listing.vendorId);
  revalidatePath("/", "layout");
  return {};
}

export async function deleteReview(reviewId: string): Promise<FormState> {
  await requirePermission("records.delete", "/admin/reviews");
  const review = await prisma.review.findUnique({ where: { id: reviewId }, select: { listingId: true, listing: { select: { vendorId: true } } } });
  if (!review) return { error: a.stale };
  await prisma.review.delete({ where: { id: reviewId } });
  await refreshListingRating(review.listingId);
  await refreshVendor(review.listing.vendorId);
  revalidatePath("/", "layout");
  return {};
}

// Cancels a booking for both sides, for example after a dispute or a safety problem.
export async function adminCancelBooking(bookingId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requirePermission("bookings.manage", "/admin/bookings");
  const reason = reasonFrom(fd);
  if (!reason) return { fieldErrors: { reason: a.reasonRequired } };

  const { count } = await prisma.booking.updateMany({
    where: { id: bookingId, status: { in: ["REQUESTED", "CONFIRMED"] } },
    data: { status: "CANCELLED", cancelledBy: "ADMIN", cancelReason: reason, cancelledAt: new Date() },
  });
  if (!count) return { error: a.stale };
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { touristId: true, contactPhone: true, listing: { select: { title: true, vendor: { select: { userId: true } } } } },
  });
  if (booking) {
    const params = { listing: booking.listing.title, reason };
    await notify(booking.touristId, "bookingCancelledByAdmin", params, "/bookings", booking.contactPhone);
    await notify(booking.listing.vendor.userId, "bookingCancelledByAdmin", params, "/vendor/bookings");
  }
  revalidatePath("/", "layout");
  return {};
}

// Closes a trip request, such as spam or a request that breaks the rules. Vendors with
// an open offer are told it was not chosen, as when the tourist closes it.
export async function adminCloseTripRequest(requestId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requirePermission("requests.manage", "/admin/requests");
  const reason = reasonFrom(fd);
  if (!reason) return { fieldErrors: { reason: a.reasonRequired } };

  const request = await prisma.tripRequest.findUnique({ where: { id: requestId }, include: { category: true, location: true } });
  if (!request) return { error: a.stale };
  const declined = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM \`TripRequest\` WHERE id = ${requestId} FOR UPDATE`;
    const { count } = await tx.tripRequest.updateMany({ where: { id: requestId, status: "OPEN" }, data: { status: "CLOSED" } });
    if (!count) return null;
    const offers = await tx.offer.findMany({ where: { requestId, status: "ACTIVE" }, select: { vendor: { select: { userId: true } } } });
    await tx.offer.updateMany({ where: { requestId, status: "ACTIVE" }, data: { status: "DECLINED" } });
    return offers;
  });
  if (!declined) return { error: a.stale };

  const trip = tripLabel(request);
  await notify(request.touristId, "tripRequestClosedByAdmin", { trip, reason }, `/requests/${requestId}`);
  await Promise.all(declined.map((o) => notify(o.vendor.userId, "offerNotChosen", { trip }, `/vendor/requests/${requestId}`)));
  revalidatePath("/", "layout");
  return {};
}

// Resolves a reported problem as completed or cancelled, with a note both sides see.
export async function resolveDispute(disputeId: string, outcome: "COMPLETED" | "CANCELLED", _: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePermission("disputes.manage", "/admin/disputes");
  const result = await resolveDisputeFor({ id: me.id }, disputeId, outcome, fd);
  if (!result.error && !result.fieldErrors) revalidatePath("/", "layout");
  return result;
}

// Closes a report about a listing or vendor, with a note the reporter sees.
export async function resolveReport(reportId: string, outcome: "ACTION_TAKEN" | "NO_ACTION", _: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePermission("reports.manage", "/admin/reports");
  const result = await resolveReportFor({ id: me.id }, reportId, outcome, fd);
  if (!result.error && !result.fieldErrors) revalidatePath("/admin", "layout");
  return result;
}
