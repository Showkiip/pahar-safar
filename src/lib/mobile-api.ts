import type { OfferStatus, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { nextStep } from "./accounts";
import { billableUnits, isActiveCategory } from "./categories";
import { prisma } from "./db";
import type { FormState } from "./form";
import { durationLabel, formatDate, formatPrice, toDateString, todayInPakistan } from "./format";
import { autoCompleteAt, travellerCanConfirm, vendorCanMarkDone } from "./booking-done";
import { autoCompleteBookings } from "./booking-done-service";
import { canReportProblem } from "./disputes";
import { asStoredItinerary, signedItineraryPath } from "./itinerary-file";
import { linkTo } from "./mail";
import { mobileUser } from "./mobile-session";
import { t } from "./strings";
import {
  asIdList,
  cityPathOf,
  listingsForRequest,
  placeNamesFor,
  requestsForVendor,
  requestTitle,
  startingPricesFor,
} from "./trip-request-queries";
import { dailyOffersMessage, offersSentToday } from "./trip-request-service";
import { acceptsOffers, canAcceptOffers, canSendOffer, DAILY_OFFERS, MAX_QUESTIONS_PER_VENDOR, offersLeftToday, requestState, typicalRange } from "./trip-requests";

// The JSON API behind the mobile app. Every call but sign-in carries the token from
// sign-in as "Authorization: Bearer <token>". Errors come back as
// { error?: string, fieldErrors?: Record<string, string> } with a 4xx status, using
// the same messages as the website.

export type MobileUser = NonNullable<Awaited<ReturnType<typeof mobileUser>>>;

export function fail(status: number, error: string, fieldErrors?: Record<string, string>) {
  return Response.json({ error, ...(fieldErrors ? { fieldErrors } : {}) }, { status, headers: { "Cache-Control": "no-store" } });
}

export function ok(data: unknown) {
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

// Runs a handler for a signed-in person, or answers 401 so the app shows sign-in again.
export function signedIn<C>(handler: (user: MobileUser, request: Request, context: C) => Promise<Response>) {
  return async (request: Request, context: C) => {
    const user = await mobileUser(request);
    if (!user) return fail(401, t.mobile.signedOut);
    return handler(user, request, context);
  };
}

// A form result from the shared trip request rules, as a response. Saved changes
// refresh the website's pages too.
export function formResult(result: FormState, extra: Record<string, unknown> = {}) {
  if (result.fieldErrors) return fail(422, result.error ?? t.mobile.checkFields, result.fieldErrors);
  if (result.error) return fail(409, result.error);
  revalidatePath("/", "layout");
  return ok({ ok: true, ...extra });
}

// The app sends JSON, or a multipart form when it attaches a file; the shared rules
// read FormData, as the website's forms send.
export async function readForm(request: Request) {
  if ((request.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    try {
      return await request.formData();
    } catch {
      return new FormData();
    }
  }
  const fd = new FormData();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fd;
  }
  if (!body || typeof body !== "object") return fd;
  for (const [key, value] of Object.entries(body)) {
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (typeof item === "string" || typeof item === "number") fd.append(key, String(item).slice(0, 5000));
    }
  }
  return fd;
}

export function me(user: MobileUser) {
  const vendor = user.role === "VENDOR" ? user.vendor : null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    mode: vendor ? ("vendor" as const) : ("tourist" as const),
    // What a tourist must finish on the website before posting a request.
    nextStep: nextStep(user),
    vendor: vendor
      ? {
          displayName: vendor.displayName,
          approved: vendor.verificationStatus === "APPROVED",
          status: vendor.verificationStatus,
          providerType: vendor.providerType,
        }
      : null,
    websiteUrl: linkTo("/"),
  };
}

const summaryInclude = {
  category: { select: { key: true } },
  location: { select: { name: true, path: true } },
} as const satisfies Prisma.TripRequestInclude;

type SummaryRow = Prisma.TripRequestGetPayload<{ include: typeof summaryInclude }>;

function summary(request: SummaryRow, placeNames: Record<string, string>, now: Date) {
  const isTour = request.category.key === "TOUR_PACKAGE";
  const state = requestState(request, now);
  return {
    id: request.id,
    kind: isTour ? ("TOUR" as const) : ("SERVICE" as const),
    title: requestTitle(request),
    category: request.category.key,
    place: request.location.name,
    places: asIdList(request.places).map((id) => placeNames[id]).filter(Boolean),
    services: asIdList(request.services).map((s) => t.requests.serviceNames[s as keyof typeof t.requests.serviceNames] ?? s),
    stayLevel: request.stayLevel ? t.requests.stayLevels[request.stayLevel] : null,
    startDate: toDateString(request.startDate),
    endDate: toDateString(request.endDate),
    people: request.people,
    budget: request.budget,
    budgetLabel: request.budget ? formatPrice(request.budget) : null,
    note: request.note,
    state,
    stateLabel: t.requests.states[state],
    expiresAt: request.expiresAt.toISOString(),
    createdAt: request.createdAt.toISOString(),
  };
}

const OFFER_ORDER: Record<OfferStatus, number> = { ACCEPTED: 0, ACTIVE: 1, DECLINED: 2, WITHDRAWN: 3 };

export async function requestList(user: MobileUser) {
  const now = new Date();
  const vendor = user.role === "VENDOR" ? user.vendor : null;

  if (!vendor) {
    const requests = await prisma.tripRequest.findMany({
      where: { touristId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { ...summaryInclude, _count: { select: { offers: { where: { status: { in: ["ACTIVE", "ACCEPTED"] } } } } } },
    });
    const names = await placeNamesFor(requests);
    return { mode: "tourist" as const, requests: requests.map((r) => ({ ...summary(r, names, now), offerCount: r._count.offers })) };
  }

  const match = vendor.verificationStatus === "APPROVED" ? await requestsForVendor(vendor) : null;
  const [open, offers] = await Promise.all([
    match
      ? prisma.tripRequest.findMany({
          where: { ...match, status: "OPEN", expiresAt: { gt: now }, offers: { none: { vendorId: vendor.id } } },
          orderBy: { expiresAt: "asc" },
          take: 50,
          include: summaryInclude,
        })
      : [],
    prisma.offer.findMany({
      where: { vendorId: vendor.id },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { request: { include: summaryInclude } },
    }),
  ]);
  const names = await placeNamesFor([...open, ...offers.map((o) => o.request)]);
  return {
    mode: "vendor" as const,
    canSeeRequests: Boolean(match),
    approved: vendor.verificationStatus === "APPROVED",
    open: open.map((r) => summary(r, names, now)),
    offered: offers.map((o) => ({
      ...summary(o.request, names, now),
      myOffer: { price: o.price, priceLabel: formatPrice(o.price), status: o.status, statusLabel: t.requests.offerStatus[o.status] },
    })),
  };
}

async function typicalFor(request: SummaryRow) {
  const cityPath = cityPathOf(request.location.path) ?? request.location.path;
  const units = isActiveCategory(request.category.key)
    ? billableUnits(request.category.key, toDateString(request.startDate), toDateString(request.endDate))
    : 0;
  const range = typicalRange(await startingPricesFor(request.categoryId, cityPath), units);
  return range ? t.requests.typical(formatPrice(range.low), formatPrice(range.high)) : null;
}

// The PDF plan's name and a signed link to open it, for this person only.
function pdfFor(offer: { id: string; itineraryFile: unknown }, userId: string) {
  const file = asStoredItinerary(offer.itineraryFile);
  return file ? { name: file.name, url: signedItineraryPath(offer.id, userId) } : null;
}

// The booking made from the chosen offer, and what each side can do to finish the trip.
async function tripBooking(offerId: string | undefined) {
  if (!offerId) return null;
  await autoCompleteBookings();
  const booking = await prisma.booking.findUnique({
    where: { offerId },
    include: { review: { select: { id: true } }, dispute: { select: { outcome: true, note: true } } },
  });
  if (!booking) return null;
  const today = todayInPakistan();
  return {
    id: booking.id,
    status: booking.status,
    statusLabel: t.booking.status[booking.status],
    doneByVendor: booking.status === "CONFIRMED" && !!booking.vendorDoneAt,
    // The day it completes without the traveller, once the vendor has marked it done.
    autoCompleteOn: booking.status === "CONFIRMED" && booking.vendorDoneAt ? formatDate(autoCompleteAt(booking.vendorDoneAt)) : null,
    canConfirm: travellerCanConfirm(booking, today),
    canMarkDone: vendorCanMarkDone(booking, today),
    reviewed: !!booking.review,
    canReport: canReportProblem(booking),
    // A reported problem: open while DISPUTED, then the note staff left when resolving it.
    inDispute: booking.status === "DISPUTED",
    resolutionNote: booking.dispute?.outcome ? booking.dispute.note : null,
  };
}

// The tourist's own request with every offer, or null when it is not theirs.
export async function touristRequest(user: MobileUser, id: string) {
  const request = await prisma.tripRequest.findFirst({
    where: { id, touristId: user.id },
    include: {
      ...summaryInclude,
      offers: {
        where: { status: { not: "WITHDRAWN" } },
        orderBy: { price: "asc" },
        include: {
          vendor: { select: { displayName: true, level: true, avgResponseMins: true, verificationStatus: true } },
          listing: { select: { title: true, ratingAvg: true, reviewCount: true, status: true } },
        },
      },
      questions: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!request) return null;
  const now = new Date();
  const acceptable = canAcceptOffers(request, now);
  const [names, typical] = await Promise.all([placeNamesFor([request]), typicalFor(request)]);
  const offers = [...request.offers].sort((a, b) => OFFER_ORDER[a.status] - OFFER_ORDER[b.status]);
  return {
    as: "tourist" as const,
    request: summary(request, names, now),
    contactPhone: request.contactPhone,
    typical,
    canClose: request.status === "OPEN",
    booking: await tripBooking(offers.find((o) => o.status === "ACCEPTED")?.id),
    offers: offers.map((offer) => {
      const custom = offer.listing.status === "CUSTOM";
      const bookable = (offer.listing.status === "LIVE" || custom) && offer.vendor.verificationStatus === "APPROVED";
      return {
        id: offer.id,
        vendorId: offer.vendorId,
        canMessage: offer.status === "ACTIVE" || offer.status === "ACCEPTED",
        vendorName: offer.vendor.displayName,
        level: t.levels[offer.vendor.level],
        rating: !custom && offer.listing.reviewCount > 0 ? offer.listing.ratingAvg : null,
        reviewCount: custom ? 0 : offer.listing.reviewCount,
        respondsIn: offer.vendor.avgResponseMins !== null ? durationLabel(offer.vendor.avgResponseMins) : null,
        listingTitle: custom ? null : offer.listing.title,
        price: offer.price,
        priceLabel: formatPrice(offer.price),
        note: offer.note,
        itinerary: offer.itinerary,
        itineraryPdf: pdfFor(offer, user.id),
        status: offer.status,
        statusLabel: t.requests.offerStatus[offer.status],
        canAccept: acceptable && offer.status === "ACTIVE" && bookable,
      };
    }),
    questions: request.questions.map((q) => ({
      id: q.id,
      question: q.question,
      answer: q.answer,
      canAnswer: !q.answer,
    })),
  };
}

// A request as a vendor sees it: no tourist name or phone, only their own offer.
export async function vendorRequest(user: MobileUser, id: string) {
  const vendor = user.role === "VENDOR" ? user.vendor : null;
  if (!vendor) return null;
  const approved = vendor.verificationStatus === "APPROVED";
  const match = approved ? await requestsForVendor(vendor) : null;
  const request = await prisma.tripRequest.findFirst({
    where: { id, OR: [{ offers: { some: { vendorId: vendor.id } } }, ...(match ? [match] : [])] },
    include: {
      ...summaryInclude,
      offers: { where: { vendorId: vendor.id }, include: { listing: { select: { status: true } } } },
      questions: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!request) return null;
  const now = new Date();
  const mine = request.offers[0] ?? null;
  const isTour = request.category.key === "TOUR_PACKAGE";
  const cityPath = cityPathOf(request.location.path) ?? request.location.path;
  const [names, typical, listings, sentToday] = await Promise.all([
    placeNamesFor([request]),
    typicalFor(request),
    isTour
      ? []
      : prisma.listing.findMany({
          where: { vendorId: vendor.id, ...listingsForRequest(request.categoryId, cityPath) },
          orderBy: { title: "asc" },
          select: { id: true, title: true },
        }),
    offersSentToday(vendor.id, now),
  ]);
  const open = acceptsOffers(request, now);
  // Only a first offer on a request counts towards the daily limit.
  const offersLeft = offersLeftToday(vendor.level, sentToday);
  const outOfOffers = !mine && offersLeft === 0;
  // One offer per trip: once sent (even if withdrawn later) it cannot be changed or sent again.
  const mayAct = approved && open && canSendOffer(mine);
  const asked = request.questions.filter((q) => q.vendorId === vendor.id).length;
  return {
    as: "vendor" as const,
    request: summary(request, names, now),
    typical,
    approved,
    listings,
    canOffer: mayAct && !outOfOffers,
    // New offers left today and the daily limit (both null when there is no limit), and
    // the reason this vendor cannot offer here today.
    offersLeftToday: mine ? null : offersLeft,
    dailyOfferLimit: DAILY_OFFERS[vendor.level],
    offerBlocked: mayAct && outOfOffers ? dailyOffersMessage(vendor.level) : null,
    // Questions now go in the private chat; older questions still show below.
    canAsk: false,
    canMessage: mayAct || mine?.status === "ACTIVE" || mine?.status === "ACCEPTED",
    questionsLeft: Math.max(0, MAX_QUESTIONS_PER_VENDOR - asked),
    needsItinerary: isTour,
    booking: await tripBooking(mine?.status === "ACCEPTED" ? mine.id : undefined),
    myOffer: mine
      ? {
          id: mine.id,
          price: mine.price,
          priceLabel: formatPrice(mine.price),
          note: mine.note,
          itinerary: mine.itinerary,
          itineraryPdf: pdfFor(mine, user.id),
          listingId: mine.listing.status === "CUSTOM" ? null : mine.listingId,
          status: mine.status,
          statusLabel: t.requests.offerStatus[mine.status],
          canWithdraw: mine.status === "ACTIVE" && request.status === "OPEN",
        }
      : null,
    questions: request.questions.map((q) => ({
      id: q.id,
      question: q.question,
      answer: q.answer,
      mine: q.vendorId === vendor.id,
    })),
  };
}
