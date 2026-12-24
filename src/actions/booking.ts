"use server";

import type { BookingStatus, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canTransact, kycState } from "@/lib/accounts";
import { billableUnits, isActiveCategory, peopleLimit, type FieldValues } from "@/lib/categories";
import { blockContacts } from "@/lib/contact-guard";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { normalizePhone, parseDateInput, todayInPakistan } from "@/lib/format";
import { asExtras, asRequirements, extraAmount, type BookedExtra, type BookingAnswer } from "@/lib/listing-content";
import { refreshAfterCancellation } from "@/lib/cancellations";
import { refreshVendor } from "@/lib/metrics";
import { cancelByTravellerFor, confirmCompletedFor, markDoneFor, reviewFor } from "@/lib/booking-done-service";
import { reportProblemFor } from "@/lib/dispute-service";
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
  const typed: Record<string, string> = {};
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
    // Choices are the vendor's own words, so only typed answers are checked.
    if (question.type !== "CHOICE") typed[`answer.${i}`] = answer;
    answers.push({ question: question.text, answer });
  });

  const contactPhone = normalizePhone(String(fd.get("contactPhone") ?? ""));
  if (!contactPhone) fieldErrors.contactPhone = t.wizard.errors.phone;

  // The vendor sees the message and answers before confirming, so no contact details yet.
  const message = String(fd.get("message") ?? "").trim().slice(0, 1000);
  await blockContacts(
    user.id,
    "BOOKING",
    { message, ...typed },
    fieldErrors,
  );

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
      message: message || null,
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
  const result = await cancelByTravellerFor({ id: user.id, name: user.name }, id);
  if (!result.error) revalidatePath("/", "layout");
  return result;
}

// Finishing a trip takes both sides: the vendor marks it done, the traveller confirms.
// The traveller can confirm without waiting, so a vendor cannot block a review.
export async function markBookingDone(id: string): Promise<FormState> {
  const vendor = await requireVendor();
  const result = await markDoneFor(vendor.id, id);
  if (!result.error) revalidatePath("/", "layout");
  return result;
}

export async function confirmBookingCompleted(id: string): Promise<FormState> {
  const user = await requireUser("/bookings");
  const result = await confirmCompletedFor({ id: user.id, name: user.name }, id);
  if (!result.error) revalidatePath("/", "layout");
  return result;
}

export async function submitReview(bookingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/bookings");
  const result = await reviewFor({ id: user.id, name: user.name }, bookingId, fd);
  if (!result.error && !result.fieldErrors) revalidatePath("/", "layout");
  return result;
}

// The traveller reports a problem with a trip the vendor marked done. Staff then decide.
export async function reportProblem(bookingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/bookings");
  const result = await reportProblemFor({ id: user.id, name: user.name }, bookingId, fd);
  if (!result.error && !result.fieldErrors) revalidatePath("/", "layout");
  return result;
}
