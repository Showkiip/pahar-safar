"use server";

import type { BookingStatus, Prisma } from "@prisma/client";
import { Prisma as PrismaRuntime } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canTransact, kycState } from "@/lib/accounts";
import { billableUnits, isActiveCategory, peopleLimit, type FieldValues } from "@/lib/categories";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { normalizePhone, parseDateInput, toDateString, todayInPakistan } from "@/lib/format";
import { asExtras, asRequirements, extraAmount, type BookedExtra, type BookingAnswer } from "@/lib/listing-content";
import { refreshAfterCancellation } from "@/lib/cancellations";
import { refreshListingRating, refreshVendor } from "@/lib/metrics";
import { notify, notifyTourist, notifyVendorOf } from "@/lib/notifications";
import { requireUser, requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

const extraLabel = (extra: { key: string; label?: string }) =>
  extra.label ?? t.extras[extra.key as keyof typeof t.extras] ?? extra.key;

const e = t.booking.errors;
const parseDate = parseDateInput;

export async function createBooking(listingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { category: true, vendor: true, packages: { where: { active: true } } },
  });
  if (!listing || listing.status !== "LIVE" || !isActiveCategory(listing.category.key)) return { error: e.unavailable };
  if (user.vendor?.id === listing.vendorId) return { error: e.own };
  if (!user.emailVerifiedAt) return { error: t.auth.verifyNeeded };
  if (!canTransact(kycState(user.kyc))) return { error: t.kyc.needed };

  const fieldErrors: Record<string, string> = {};
  const pkg = listing.packages.find((p) => p.id === fd.get("packageId"));
  if (!pkg) return { error: e.package };

  const startDate = parseDate(fd.get("startDate"));
  const endDate = parseDate(fd.get("endDate"));
  if (!startDate) fieldErrors.startDate = e.startInvalid;
  else if (startDate < todayInPakistan()) fieldErrors.startDate = e.startPast;
  if (!endDate) fieldErrors.endDate = e.endInvalid;

  let units = 0;
  if (startDate && endDate) {
    units = billableUnits(listing.category.key, startDate, endDate);
    if (units < 1) {
      fieldErrors.endDate = listing.category.key === "STAY" ? e.endBeforeStart : e.endOnOrAfterStart;
    } else if (units > 60) {
      fieldErrors.endDate = e.tooLong;
    }
  }

  const peopleRaw = String(fd.get("people") ?? "").trim();
  const people = /^\d+$/.test(peopleRaw) ? Number(peopleRaw) : NaN;
  const maxPeople = peopleLimit(pkg.fields as FieldValues, listing.attributes as FieldValues);
  if (!Number.isInteger(people) || people < 1) fieldErrors.people = e.people;
  else if (people > maxPeople) fieldErrors.people = e.peopleMax(maxPeople);

  const answers: BookingAnswer[] = [];
  asRequirements(listing.requirements).forEach((question, i) => {
    const answer = String(fd.get(`answer.${i}`) ?? "").trim().slice(0, 500);
    if (!answer) {
      if (question.required) fieldErrors[`answer.${i}`] = e.answerRequired;
      return;
    }
    if (question.type === "CHOICE" && !question.options.includes(answer)) {
      fieldErrors[`answer.${i}`] = e.answerOption;
      return;
    }
    answers.push({ question: question.text, answer });
  });

  const contactPhone = normalizePhone(String(fd.get("contactPhone") ?? ""));
  if (!contactPhone) fieldErrors.contactPhone = t.wizard.errors.phone;

  if (Object.keys(fieldErrors).length || !startDate || !endDate || !contactPhone) return { fieldErrors };

  const picked = new Set(fd.getAll("extras").map(String));
  const booked: BookedExtra[] = asExtras(listing.extras)
    .filter((extra) => picked.has(extra.key))
    .map((extra) => ({ label: extraLabel(extra), amount: extraAmount(extra, units) }));
  const extrasTotal = booked.reduce((sum, extra) => sum + extra.amount, 0);

  await prisma.booking.create({
    data: {
      touristId: user.id,
      listingId,
      packageId: pkg.id,
      startDate: new Date(`${startDate}T00:00:00Z`),
      endDate: new Date(`${endDate}T00:00:00Z`),
      people,
      contactPhone,
      message: String(fd.get("message") ?? "").trim().slice(0, 1000) || null,
      answers,
      unitPrice: pkg.price,
      units,
      totalPrice: pkg.price * units + extrasTotal,
      extras: booked,
      extrasTotal,
    },
  });
  await notify(listing.vendor.userId, "bookingRequested", { name: user.name, listing: listing.title }, "/vendor/bookings");
  revalidatePath("/", "layout");
  redirect("/bookings");
}

// Moves a booking only if it is still in an expected state, so a double click or
// a race between tourist and vendor cannot apply two transitions.
async function transition(
  where: Prisma.BookingWhereInput,
  from: BookingStatus[],
  data: Prisma.BookingUpdateManyMutationInput,
): Promise<boolean> {
  const { count } = await prisma.booking.updateMany({ where: { ...where, status: { in: from } }, data });
  return count === 1;
}

async function finishVendorAction(vendorId: string, moved: boolean): Promise<FormState> {
  if (!moved) return { error: e.stale };
  await refreshVendor(vendorId);
  revalidatePath("/", "layout");
  return {};
}

export async function acceptBooking(id: string): Promise<FormState> {
  const vendor = await requireVendor();
  const now = new Date();
  const moved = await transition({ id, listing: { vendorId: vendor.id } }, ["REQUESTED"], {
    status: "CONFIRMED",
    respondedAt: now,
    confirmedAt: now,
  });
  if (moved) await notifyTourist(id, "bookingAccepted");
  return finishVendorAction(vendor.id, moved);
}

export async function declineBooking(id: string): Promise<FormState> {
  const vendor = await requireVendor();
  const moved = await transition({ id, listing: { vendorId: vendor.id } }, ["REQUESTED"], {
    status: "CANCELLED",
    cancelledBy: "VENDOR",
    cancelledAt: new Date(),
    respondedAt: new Date(),
  });
  if (moved) await notifyTourist(id, "bookingDeclined");
  return finishVendorAction(vendor.id, moved);
}

export async function vendorCancelBooking(id: string): Promise<FormState> {
  const vendor = await requireVendor();
  const moved = await transition({ id, listing: { vendorId: vendor.id } }, ["CONFIRMED"], {
    status: "CANCELLED",
    cancelledBy: "VENDOR",
    cancelledAt: new Date(),
  });
  if (!moved) return { error: e.stale };
  await notifyTourist(id, "bookingCancelledByVendor");
  // Cancelling a confirmed booking counts against the vendor's record.
  await refreshAfterCancellation(vendor.id);
  revalidatePath("/", "layout");
  return {};
}

export async function touristCancelBooking(id: string): Promise<FormState> {
  const user = await requireUser("/bookings");
  const moved = await transition({ id, touristId: user.id }, ["REQUESTED", "CONFIRMED"], {
    status: "CANCELLED",
    cancelledBy: "TOURIST",
    cancelledAt: new Date(),
  });
  if (!moved) return { error: e.stale };
  await notifyVendorOf(id, "bookingCancelledByTourist", { name: user.name });
  revalidatePath("/", "layout");
  return {};
}

// Either side can complete a finished trip, so a vendor cannot block a review
// by never marking the booking complete.
export async function completeBooking(id: string): Promise<FormState> {
  const user = await requireUser("/bookings");
  const booking = await prisma.booking.findUnique({ where: { id }, include: { listing: true } });
  const isParty = booking && (booking.touristId === user.id || booking.listing.vendorId === user.vendor?.id);
  if (!isParty) return { error: e.stale };
  if (toDateString(booking.endDate) > todayInPakistan()) return { error: e.tooEarly };

  const moved = await transition({ id }, ["CONFIRMED"], { status: "COMPLETED" });
  if (!moved) return { error: e.stale };
  if (booking.touristId !== user.id) await notifyTourist(id, "bookingCompleted");
  revalidatePath("/", "layout");
  return {};
}

export async function submitReview(bookingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/bookings");
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.touristId !== user.id || booking.status !== "COMPLETED") return { error: e.notCompleted };

  const rating = Number(fd.get("rating"));
  const text = String(fd.get("text") ?? "").trim();
  const fieldErrors: Record<string, string> = {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fieldErrors.rating = e.rating;
  if (text.length < 10) fieldErrors.text = e.reviewText;
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  try {
    await prisma.review.create({
      data: { bookingId, listingId: booking.listingId, authorId: user.id, rating, text: text.slice(0, 2000) },
    });
  } catch (error) {
    if (error instanceof PrismaRuntime.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: e.alreadyReviewed };
    }
    throw error;
  }
  await refreshListingRating(booking.listingId);
  await notifyVendorOf(bookingId, "reviewReceived", { name: user.name, rating: String(rating) });
  revalidatePath("/", "layout");
  return {};
}
