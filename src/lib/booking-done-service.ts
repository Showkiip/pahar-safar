// Finishing a trip: the vendor marks it done, the traveller confirms it.
// Shared by the website's actions and the mobile API.
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { todayInPakistan } from "./format";
import type { FormState } from "./form";
import {
  autoCompleteCutoff,
  REVIEW_TEXT_MAX,
  reviewBlock,
  reviewFieldErrors,
  shouldAutoComplete,
  travellerCanCancel,
  travellerCanConfirm,
  vendorCanMarkDone,
} from "./booking-done";
import { refreshListingRating } from "./metrics";
import { notifyTourist, notifyVendorOf } from "./notifications";
import { t } from "./strings";

const e = t.booking.errors;

export async function markDoneFor(vendorId: string, bookingId: string): Promise<FormState> {
  const booking = await prisma.booking.findFirst({ where: { id: bookingId, listing: { vendorId } } });
  if (!booking) return { error: e.stale };
  if (booking.vendorDoneAt && booking.status === "CONFIRMED") return { error: e.alreadyDone };
  if (!vendorCanMarkDone(booking, todayInPakistan())) {
    return { error: booking.status === "CONFIRMED" ? e.tooEarly : e.stale };
  }
  const { count } = await prisma.booking.updateMany({
    where: { id: bookingId, status: "CONFIRMED", vendorDoneAt: null },
    data: { vendorDoneAt: new Date() },
  });
  if (count !== 1) return { error: e.stale };
  await notifyTourist(bookingId, "bookingDoneByVendor");
  return {};
}

export async function confirmCompletedFor(user: { id: string; name: string }, bookingId: string): Promise<FormState> {
  const booking = await prisma.booking.findFirst({ where: { id: bookingId, touristId: user.id } });
  if (!booking) return { error: e.stale };
  if (!travellerCanConfirm(booking, todayInPakistan())) {
    return { error: booking.status === "CONFIRMED" ? e.tooEarly : e.stale };
  }
  const { count } = await prisma.booking.updateMany({ where: { id: bookingId, status: "CONFIRMED" }, data: { status: "COMPLETED" } });
  if (count !== 1) return { error: e.stale };
  await notifyVendorOf(bookingId, "bookingConfirmedByTourist", { name: user.name });
  return {};
}

// The traveller cancels a booking, unless the vendor already marked the trip done.
// The update repeats the rule, so a "done" that lands at the same moment still wins.
export async function cancelByTravellerFor(user: { id: string; name: string }, bookingId: string): Promise<FormState> {
  const booking = await prisma.booking.findFirst({ where: { id: bookingId, touristId: user.id } });
  if (!booking) return { error: e.stale };
  if (!travellerCanCancel(booking)) return { error: booking.vendorDoneAt && booking.status === "CONFIRMED" ? e.cannotCancelDone : e.stale };
  const { count } = await prisma.booking.updateMany({
    where: { id: bookingId, touristId: user.id, status: { in: ["REQUESTED", "CONFIRMED"] }, vendorDoneAt: null },
    data: { status: "CANCELLED", cancelledBy: "TOURIST", cancelledAt: new Date() },
  });
  if (count !== 1) return { error: e.stale };
  await notifyVendorOf(bookingId, "bookingCancelledByTourist", { name: user.name });
  return {};
}

// Completes trips the vendor marked done when the traveller has not answered in time.
// Runs whenever bookings are shown, so no scheduler is needed.
export async function autoCompleteBookings(now = new Date()) {
  const due = await prisma.booking.findMany({
    where: { status: "CONFIRMED", vendorDoneAt: { lte: autoCompleteCutoff(now) } },
    select: { id: true, status: true, vendorDoneAt: true },
  });
  for (const { id } of due.filter((booking) => shouldAutoComplete(booking, now))) {
    const { count } = await prisma.booking.updateMany({ where: { id, status: "CONFIRMED" }, data: { status: "COMPLETED" } });
    if (count === 1) await notifyTourist(id, "bookingCompleted");
  }
}

// The traveller's rating and review, once the trip is completed. One per booking.
export async function reviewFor(user: { id: string; name: string }, bookingId: string, fd: FormData): Promise<FormState> {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { review: { select: { id: true } } } });
  const blocked = reviewBlock(booking && { ...booking, hasReview: !!booking.review }, user.id);
  if (blocked || !booking) return { error: blocked === "alreadyReviewed" ? e.alreadyReviewed : e.notCompleted };

  const rating = Number(fd.get("rating"));
  const text = String(fd.get("text") ?? "").trim();
  const invalid = reviewFieldErrors(rating, text);
  const fieldErrors: Record<string, string> = {};
  if (invalid.rating) fieldErrors.rating = e.rating;
  if (invalid.text) fieldErrors.text = e.reviewText;
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  try {
    await prisma.review.create({
      data: { bookingId, listingId: booking.listingId, authorId: user.id, rating, text: text.slice(0, REVIEW_TEXT_MAX) },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: e.alreadyReviewed };
    throw error;
  }
  await refreshListingRating(booking.listingId);
  await notifyVendorOf(bookingId, "reviewReceived", { name: user.name, rating: String(rating) });
  return {};
}
