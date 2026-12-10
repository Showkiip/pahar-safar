"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canTransact, kycState } from "@/lib/accounts";
import { billableUnits, isActiveCategory } from "@/lib/categories";
import { prisma, type Tx } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { formatPrice, normalizePhone, parseDateInput, todayInPakistan } from "@/lib/format";
import { refreshVendor } from "@/lib/metrics";
import { notify } from "@/lib/notifications";
import { getActiveCategories } from "@/lib/queries";
import { requireUser, requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";
import { cityPathOf, listingsForRequest, tripLabel } from "@/lib/trip-request-queries";
import {
  acceptsOffers,
  canAcceptOffers,
  hasContactDetails,
  MAX_OFFERS_PER_REQUEST,
  MAX_OPEN_REQUESTS,
  MAX_PEOPLE,
  MAX_PRICE,
  MIN_PRICE,
  NOTE_MIN,
  OFFER_NOTE_MAX,
  parseWholeNumber,
  REQUEST_NOTE_MAX,
  requestExpiry,
} from "@/lib/trip-requests";

const e = t.requests.errors;
const priceRange = () => e.price(formatPrice(MIN_PRICE), formatPrice(MAX_PRICE));

// Every change to a request or its offers locks the request row first, so two vendors
// cannot both take the last offer slot, and an offer cannot change while it is accepted.
async function lockRequest(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM \`TripRequest\` WHERE id = ${id} FOR UPDATE`;
}

function readNote(fd: FormData, max: number, errors: Record<string, string>) {
  const note = String(fd.get("note") ?? "").trim();
  if (note.length < NOTE_MIN || note.length > max) errors.note = e.note(NOTE_MIN, max);
  else if (hasContactDetails(note)) errors.note = e.contact;
  return note;
}

export async function createTripRequest(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/requests/new");
  if (!user.emailVerifiedAt) return { error: t.auth.verifyNeeded };
  if (!canTransact(kycState(user.kyc))) return { error: t.kyc.needed };
  const fieldErrors: Record<string, string> = {};

  const categories = await getActiveCategories();
  const category = categories.find((c) => c.id === fd.get("categoryId"));
  if (!category || !isActiveCategory(category.key)) fieldErrors.categoryId = e.category;

  const city = await prisma.location.findFirst({ where: { id: String(fd.get("locationId") ?? ""), type: "CITY" } });
  if (!city) fieldErrors.locationId = e.city;

  const startDate = parseDateInput(fd.get("startDate"));
  const endDate = parseDateInput(fd.get("endDate"));
  if (!startDate) fieldErrors.startDate = e.startInvalid;
  else if (startDate <= todayInPakistan()) fieldErrors.startDate = e.startTooSoon;
  if (!endDate) fieldErrors.endDate = e.endInvalid;
  if (startDate && endDate && category && isActiveCategory(category.key)) {
    const units = billableUnits(category.key, startDate, endDate);
    if (units < 1) fieldErrors.endDate = category.key === "STAY" ? e.endBeforeStart : e.endOnOrAfterStart;
    else if (units > 60) fieldErrors.endDate = e.tooLong;
  }

  const people = parseWholeNumber(fd.get("people"));
  if (people === null || people < 1 || people > MAX_PEOPLE) fieldErrors.people = e.people(MAX_PEOPLE);

  const budgetRaw = String(fd.get("budget") ?? "").trim();
  const budget = budgetRaw ? parseWholeNumber(budgetRaw) : null;
  if (budgetRaw && (budget === null || budget < MIN_PRICE || budget > MAX_PRICE)) {
    fieldErrors.budget = e.budget(formatPrice(MIN_PRICE), formatPrice(MAX_PRICE));
  }

  const note = readNote(fd, REQUEST_NOTE_MAX, fieldErrors);
  const contactPhone = normalizePhone(String(fd.get("contactPhone") ?? ""));
  if (!contactPhone) fieldErrors.contactPhone = t.wizard.errors.phone;

  if (Object.keys(fieldErrors).length || !category || !city || !startDate || !endDate || !people || !contactPhone) {
    return { fieldErrors };
  }

  const now = new Date();
  const open = await prisma.tripRequest.count({ where: { touristId: user.id, status: "OPEN", expiresAt: { gt: now } } });
  if (open >= MAX_OPEN_REQUESTS) return { error: e.tooMany(MAX_OPEN_REQUESTS) };

  const request = await prisma.tripRequest.create({
    data: {
      touristId: user.id,
      categoryId: category.id,
      locationId: city.id,
      startDate: new Date(`${startDate}T00:00:00Z`),
      endDate: new Date(`${endDate}T00:00:00Z`),
      people,
      budget,
      note,
      contactPhone,
      expiresAt: requestExpiry(startDate, now),
    },
    include: { category: true, location: true },
  });

  const listings = await prisma.listing.findMany({
    where: listingsForRequest(category.id, city.path),
    select: { vendor: { select: { userId: true } } },
  });
  const vendorUserIds = new Set(listings.map((l) => l.vendor.userId).filter((id) => id !== user.id));
  const trip = tripLabel(request);
  await Promise.all([...vendorUserIds].map((id) => notify(id, "tripRequestNew", { trip }, `/vendor/requests/${request.id}`)));

  revalidatePath("/", "layout");
  redirect(`/requests/${request.id}`);
}

export async function closeTripRequest(id: string): Promise<FormState> {
  const user = await requireUser("/requests");
  const request = await prisma.tripRequest.findFirst({
    where: { id, touristId: user.id },
    include: { category: true, location: true },
  });
  if (!request) return { error: e.stale };

  const declined = await prisma.$transaction(async (tx) => {
    await lockRequest(tx, id);
    const { count } = await tx.tripRequest.updateMany({ where: { id, status: "OPEN" }, data: { status: "CLOSED" } });
    if (!count) return null;
    const offers = await tx.offer.findMany({ where: { requestId: id, status: "ACTIVE" }, select: { vendor: { select: { userId: true } } } });
    await tx.offer.updateMany({ where: { requestId: id, status: "ACTIVE" }, data: { status: "DECLINED" } });
    return offers;
  });
  if (!declined) return { error: e.stale };

  const trip = tripLabel(request);
  await Promise.all(declined.map((o) => notify(o.vendor.userId, "offerNotChosen", { trip }, `/vendor/requests/${id}`)));
  revalidatePath("/", "layout");
  return {};
}

export async function acceptOffer(offerId: string): Promise<FormState> {
  const user = await requireUser("/requests");
  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: {
      request: { include: { category: true, location: true } },
      listing: { select: { status: true } },
      vendor: { select: { id: true, userId: true, verificationStatus: true } },
    },
  });
  if (!offer || offer.request.touristId !== user.id) return { error: e.stale };
  if (offer.listing.status !== "LIVE" || offer.vendor.verificationStatus !== "APPROVED") return { error: e.listingGone };
  const { request } = offer;

  const result = await prisma.$transaction(async (tx) => {
    await lockRequest(tx, request.id);
    const fresh = await tx.tripRequest.findUnique({ where: { id: request.id } });
    if (!fresh || !canAcceptOffers(fresh, new Date())) return { error: e.notOpen };

    const moved = await tx.offer.updateMany({ where: { id: offerId, status: "ACTIVE" }, data: { status: "ACCEPTED" } });
    if (moved.count !== 1) return { error: e.alreadyDecided };

    const others = await tx.offer.findMany({
      where: { requestId: request.id, status: "ACTIVE" },
      select: { vendor: { select: { userId: true } } },
    });
    await tx.offer.updateMany({ where: { requestId: request.id, status: "ACTIVE" }, data: { status: "DECLINED" } });
    await tx.tripRequest.update({ where: { id: request.id }, data: { status: "BOOKED" } });

    // The vendor already agreed to this price, so the booking starts confirmed. respondedAt
    // stays empty so an instant confirmation does not distort the vendor's response time.
    await tx.booking.create({
      data: {
        touristId: user.id,
        listingId: offer.listingId,
        offerId,
        startDate: request.startDate,
        endDate: request.endDate,
        people: request.people,
        contactPhone: request.contactPhone,
        message: request.note,
        unitPrice: offer.price,
        units: 1,
        totalPrice: offer.price,
        status: "CONFIRMED",
        confirmedAt: new Date(),
      },
    });
    return { others };
  });
  if ("error" in result) return { error: result.error };

  const trip = tripLabel(request);
  await notify(offer.vendor.userId, "offerAccepted", { trip }, "/vendor/bookings");
  await Promise.all(result.others.map((o) => notify(o.vendor.userId, "offerNotChosen", { trip }, `/vendor/requests/${request.id}`)));
  await refreshVendor(offer.vendor.id);
  revalidatePath("/", "layout");
  redirect("/bookings");
}

export async function sendOffer(requestId: string, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor(`/vendor/requests/${requestId}`);
  if (vendor.verificationStatus !== "APPROVED") return { error: e.notApproved };

  const request = await prisma.tripRequest.findUnique({
    where: { id: requestId },
    include: { category: true, location: true },
  });
  if (!request || !acceptsOffers(request, new Date())) return { error: e.notOpen };
  if (request.touristId === vendor.userId) return { error: e.own };

  const fieldErrors: Record<string, string> = {};
  const cityPath = cityPathOf(request.location.path) ?? request.location.path;
  const listing = await prisma.listing.findFirst({
    where: { id: String(fd.get("listingId") ?? ""), vendorId: vendor.id, ...listingsForRequest(request.categoryId, cityPath) },
    select: { id: true },
  });
  if (!listing) fieldErrors.listingId = e.listing;

  const price = parseWholeNumber(fd.get("price"));
  if (price === null || price < MIN_PRICE || price > MAX_PRICE) fieldErrors.price = priceRange();

  const note = readNote(fd, OFFER_NOTE_MAX, fieldErrors);
  if (Object.keys(fieldErrors).length || !listing || price === null) return { fieldErrors };

  const outcome = await prisma.$transaction(async (tx) => {
    await lockRequest(tx, requestId);
    const fresh = await tx.tripRequest.findUnique({ where: { id: requestId } });
    if (!fresh || !acceptsOffers(fresh, new Date())) return { error: e.notOpen };

    const existing = await tx.offer.findUnique({ where: { requestId_vendorId: { requestId, vendorId: vendor.id } } });
    if (existing && (existing.status === "ACCEPTED" || existing.status === "DECLINED")) return { error: e.alreadyDecided };

    const takesSlot = !existing || existing.status === "WITHDRAWN";
    if (takesSlot) {
      const active = await tx.offer.count({ where: { requestId, status: "ACTIVE" } });
      if (active >= MAX_OFFERS_PER_REQUEST) return { error: e.full };
    }

    const data = { listingId: listing.id, price, note, status: "ACTIVE" as const };
    if (existing) await tx.offer.update({ where: { id: existing.id }, data });
    else await tx.offer.create({ data: { ...data, requestId, vendorId: vendor.id } });
    return { updated: !takesSlot };
  });
  if ("error" in outcome) return { error: outcome.error };

  await notify(
    request.touristId,
    outcome.updated ? "offerUpdated" : "offerReceived",
    { name: vendor.displayName, price: formatPrice(price), trip: tripLabel(request) },
    `/requests/${requestId}`,
    request.contactPhone,
  );
  revalidatePath("/", "layout");
  return {};
}

export async function withdrawOffer(offerId: string): Promise<FormState> {
  const vendor = await requireVendor("/vendor/requests");
  const offer = await prisma.offer.findFirst({ where: { id: offerId, vendorId: vendor.id }, select: { requestId: true } });
  if (!offer) return { error: e.stale };

  const moved = await prisma.$transaction(async (tx) => {
    await lockRequest(tx, offer.requestId);
    const { count } = await tx.offer.updateMany({
      where: { id: offerId, status: "ACTIVE", request: { status: "OPEN" } },
      data: { status: "WITHDRAWN" },
    });
    return count === 1;
  });
  if (!moved) return { error: e.stale };
  revalidatePath("/", "layout");
  return {};
}
