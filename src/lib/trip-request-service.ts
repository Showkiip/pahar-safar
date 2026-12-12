import { Prisma, type Vendor, type VendorLevel } from "@prisma/client";
import { attachmentName } from "@/lib/chat-rules";
import { asStoredItinerary, type StoredItinerary } from "@/lib/itinerary-file";
import { UploadError, deletePrivateDocument, storePrivateDocument, validatePdfs } from "@/lib/storage";
import { canTransact, kycState } from "@/lib/accounts";
import { billableUnits, isActiveCategory } from "@/lib/categories";
import { prisma, type Tx } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { formatPrice, normalizePhone, parseDateInput, todayInPakistan } from "@/lib/format";
import { refreshVendor } from "@/lib/metrics";
import { notify } from "@/lib/notifications";
import { getActiveCategories } from "@/lib/queries";
import type { CurrentUser } from "@/lib/session";
import { t } from "@/lib/strings";
import { rateLimit } from "@/lib/rate-limit";
import {
  cityPathOf,
  customListingFor,
  listingsForRequest,
  requestsForVendor,
  tripLabel,
  vendorUsersForRequest,
} from "@/lib/trip-request-queries";
import {
  acceptsOffers,
  ANSWER_MAX,
  canAcceptOffers,
  hasContactDetails,
  ITINERARY_MAX,
  ITINERARY_MIN,
  DAILY_OFFERS,
  MAX_OFFERS_PER_REQUEST,
  MAX_PEOPLE,
  MAX_PRICE,
  MAX_QUESTIONS_PER_VENDOR,
  MAX_TOUR_DAYS,
  MAX_TOUR_PLACES,
  MIN_PRICE,
  NOTE_MIN,
  OFFER_NOTE_MAX,
  offersLeftToday,
  pakistanDayStart,
  parseWholeNumber,
  QUESTION_MAX,
  QUESTION_MIN,
  REQUEST_NOTE_MAX,
  requestBlock,
  requestExpiry,
  STAY_LEVELS,
  TOUR_OPEN_HOURS,
  TOUR_SERVICES,
  tripDays,
} from "@/lib/trip-requests";

// The rules for trip requests, offers and questions, shared by the website's server
// actions and the mobile app's API. Callers sign the person in first and refresh pages
// afterwards; these functions only check, save and notify.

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

export async function createRequestFor(user: CurrentUser, fd: FormData): Promise<FormState & { id?: string }> {
  if (!user.emailVerifiedAt) return { error: t.auth.verifyNeeded };
  if (!canTransact(kycState(user.kyc))) return { error: t.kyc.needed };
  const fieldErrors: Record<string, string> = {};
  const kind = fd.get("kind");
  if (kind !== "SERVICE" && kind !== "TOUR") return { fieldErrors: { kind: e.kind } };
  const isTour = kind === "TOUR";

  // One service: a category and a city. Complete tour: the tour category, the
  // region of the first place, and the places and services in their own fields.
  let category: { id: string; key: import("@prisma/client").CategoryKey } | null = null;
  let locationId: string | null = null;
  let cityPath: string | null = null;
  let places: string[] = [];
  let services: string[] = [];
  let stayLevel: (typeof STAY_LEVELS)[number] | null = null;

  if (isTour) {
    category = await prisma.category.findUnique({ where: { key: "TOUR_PACKAGE" }, select: { id: true, key: true } });
    const chosen = [...new Set(fd.getAll("places").map(String))];
    const cities = chosen.length
      ? await prisma.location.findMany({ where: { id: { in: chosen }, type: "CITY" }, select: { id: true, parentId: true } })
      : [];
    if (!chosen.length || chosen.length > MAX_TOUR_PLACES || cities.length !== chosen.length) fieldErrors.places = e.places(MAX_TOUR_PLACES);
    else {
      places = chosen;
      locationId = cities.find((c) => c.id === chosen[0])?.parentId ?? null;
    }
    services = [...new Set(fd.getAll("services").map(String))].filter((x) => (TOUR_SERVICES as readonly string[]).includes(x));
    if (!services.length) fieldErrors.services = e.tourServices;
    const level = String(fd.get("stayLevel") ?? "");
    if (level && !(STAY_LEVELS as readonly string[]).includes(level)) fieldErrors.stayLevel = e.stayLevel;
    else stayLevel = (level || null) as typeof stayLevel;
  } else {
    const categories = await getActiveCategories();
    const found = categories.find((c) => c.id === fd.get("categoryId"));
    if (!found || !isActiveCategory(found.key)) fieldErrors.categoryId = e.category;
    else category = found;
    const city = await prisma.location.findFirst({ where: { id: String(fd.get("locationId") ?? ""), type: "CITY" } });
    if (!city) fieldErrors.locationId = e.city;
    else {
      locationId = city.id;
      cityPath = city.path;
    }
  }

  const startDate = parseDateInput(fd.get("startDate"));
  const endDate = parseDateInput(fd.get("endDate"));
  if (!startDate) fieldErrors.startDate = e.startInvalid;
  else if (startDate <= todayInPakistan()) fieldErrors.startDate = e.startTooSoon;
  if (!endDate) fieldErrors.endDate = e.endInvalid;
  if (startDate && endDate && isTour) {
    const days = tripDays(startDate, endDate);
    if (days < 1) fieldErrors.endDate = e.endOnOrAfterStart;
    else if (days > MAX_TOUR_DAYS) fieldErrors.endDate = e.tourTooLong(MAX_TOUR_DAYS);
  } else if (startDate && endDate && category && isActiveCategory(category.key)) {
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

  if (Object.keys(fieldErrors).length || !category || !locationId || !startDate || !endDate || !people || !contactPhone) {
    return { fieldErrors };
  }

  const now = new Date();
  const blocked = requestBlock(await requestCounts(user.id, now), user.kyc?.status);
  if (blocked) return { error: requestBlockMessage(blocked) };

  const request = await prisma.tripRequest.create({
    data: {
      touristId: user.id,
      categoryId: category.id,
      locationId,
      places,
      services,
      stayLevel,
      startDate: new Date(`${startDate}T00:00:00Z`),
      endDate: new Date(`${endDate}T00:00:00Z`),
      people,
      budget,
      note,
      contactPhone,
      expiresAt: requestExpiry(startDate, now, isTour ? TOUR_OPEN_HOURS : undefined),
    },
    include: { category: true, location: true },
  });

  const vendorUserIds = await vendorUsersForRequest({ categoryId: category.id, categoryKey: category.key, cityPath });
  vendorUserIds.delete(user.id);
  const trip = tripLabel(request);
  await Promise.all([...vendorUserIds].map((id) => notify(id, "tripRequestNew", { trip }, `/vendor/requests/${request.id}`)));

  return { id: request.id };
}

// A tourist's requests taking offers now, and those posted since midnight in Pakistan.
export async function requestCounts(touristId: string, now: Date) {
  const [open, today] = await Promise.all([
    prisma.tripRequest.count({ where: { touristId, status: "OPEN", expiresAt: { gt: now } } }),
    prisma.tripRequest.count({ where: { touristId, createdAt: { gte: pakistanDayStart(now) } } }),
  ]);
  return { open, today };
}

export function requestBlockMessage(block: NonNullable<ReturnType<typeof requestBlock>>) {
  if (block.reason === "unverified") return e.tooManyUnverified;
  if (block.reason === "daily") return e.dailyRequests(block.limit);
  return e.tooMany(block.limit);
}

// New offers a vendor has sent since midnight in Pakistan. Changes to an offer already
// sent are not new offers.
export function offersSentToday(vendorId: string, now: Date, db: Tx | typeof prisma = prisma) {
  return db.offer.count({ where: { vendorId, createdAt: { gte: pakistanDayStart(now) } } });
}

const NEXT_LEVEL: Record<VendorLevel, VendorLevel | null> = { NEW: "VERIFIED", VERIFIED: "TOP_RATED", TOP_RATED: null };

export function dailyOffersMessage(level: VendorLevel) {
  const next = NEXT_LEVEL[level];
  return e.dailyOffers(DAILY_OFFERS[level] ?? 0, t.levels[level], next ? t.requests.vendor.nextLevelOffers(t.levels[next], DAILY_OFFERS[next]) : null);
}

// The request if this vendor may see it: it fits their business or one of their
// listings, or they already offered on it.
export async function visibleRequest(vendor: Parameters<typeof requestsForVendor>[0] & { verificationStatus: string }, requestId: string) {
  const match = vendor.verificationStatus === "APPROVED" ? await requestsForVendor(vendor) : null;
  return prisma.tripRequest.findFirst({
    where: { id: requestId, OR: [{ offers: { some: { vendorId: vendor.id } } }, ...(match ? [match] : [])] },
    include: { category: true, location: true },
  });
}

export async function closeRequestFor(user: { id: string }, id: string): Promise<FormState> {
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
  return {};
}

export async function acceptOfferFor(user: { id: string }, offerId: string): Promise<FormState> {
  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: {
      request: { include: { category: true, location: true } },
      listing: { select: { status: true } },
      vendor: { select: { id: true, userId: true, verificationStatus: true } },
    },
  });
  if (!offer || offer.request.touristId !== user.id) return { error: e.stale };
  // A custom offer has no public listing; a linked listing must still be live.
  const bookable = offer.listing.status === "LIVE" || offer.listing.status === "CUSTOM";
  if (!bookable || offer.vendor.verificationStatus !== "APPROVED") return { error: e.listingGone };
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
  return {};
}

export async function sendOfferFor(vendor: Vendor, requestId: string, fd: FormData): Promise<FormState> {
  if (vendor.verificationStatus !== "APPROVED") return { error: e.notApproved };

  const request = await visibleRequest(vendor, requestId);
  if (!request || !acceptsOffers(request, new Date())) return { error: e.notOpen };
  if (request.touristId === vendor.userId) return { error: e.own };
  const isTour = request.category.key === "TOUR_PACKAGE";

  const fieldErrors: Record<string, string> = {};
  // A listing can be linked on one-service requests; otherwise the offer is custom.
  const listingId = isTour ? "" : String(fd.get("listingId") ?? "");
  let linked: { id: string } | null = null;
  if (listingId) {
    const cityPath = cityPathOf(request.location.path) ?? request.location.path;
    linked = await prisma.listing.findFirst({
      where: { id: listingId, vendorId: vendor.id, ...listingsForRequest(request.categoryId, cityPath) },
      select: { id: true },
    });
    if (!linked) fieldErrors.listingId = e.listing;
  }

  const price = parseWholeNumber(fd.get("price"));
  if (price === null || price < MIN_PRICE || price > MAX_PRICE) fieldErrors.price = priceRange();

  const note = readNote(fd, OFFER_NOTE_MAX, fieldErrors);
  let itinerary: string | null = null;
  // Complete tours: a typed plan, a PDF plan, or both. A new PDF replaces the old one.
  let newPdf: StoredItinerary | null = null;
  let keptPdf: StoredItinerary | null = null;
  if (isTour) {
    const before = await prisma.offer.findUnique({
      where: { requestId_vendorId: { requestId, vendorId: vendor.id } },
      select: { itineraryFile: true },
    });
    const upload = fd.get("itineraryPdf");
    const file = upload instanceof File && upload.size > 0 ? upload : null;
    keptPdf = fd.get("removeItineraryPdf") === "1" ? null : asStoredItinerary(before?.itineraryFile);
    if (file) {
      try {
        const [item] = await validatePdfs([file]);
        const stored = await storePrivateDocument(item);
        newPdf = { key: stored.storageKey, name: attachmentName(file.name, stored.contentType), size: item.buffer.length };
      } catch (error) {
        if (!(error instanceof UploadError)) throw error;
        fieldErrors.itineraryPdf = error.message;
      }
    }
    const hasPdf = !!(newPdf ?? keptPdf) || !!fieldErrors.itineraryPdf;
    itinerary = String(fd.get("itinerary") ?? "").trim() || null;
    if (!itinerary && !hasPdf) fieldErrors.itinerary = e.itineraryOrPdf(ITINERARY_MIN);
    else if (itinerary && !hasPdf && itinerary.length < ITINERARY_MIN) fieldErrors.itinerary = e.itinerary(ITINERARY_MIN, ITINERARY_MAX);
    else if (itinerary && itinerary.length > ITINERARY_MAX) fieldErrors.itinerary = e.itinerary(ITINERARY_MIN, ITINERARY_MAX);
    else if (itinerary && hasContactDetails(itinerary)) fieldErrors.itinerary = e.contact;
  }
  if (Object.keys(fieldErrors).length || price === null) {
    if (newPdf) await deletePrivateDocument(newPdf.key);
    return { fieldErrors };
  }
  const itineraryFile = newPdf ?? keptPdf;

  const outcome = await prisma.$transaction(async (tx) => {
    await lockRequest(tx, requestId);
    const fresh = await tx.tripRequest.findUnique({ where: { id: requestId } });
    if (!fresh || !acceptsOffers(fresh, new Date())) return { error: e.notOpen };

    const existing = await tx.offer.findUnique({ where: { requestId_vendorId: { requestId, vendorId: vendor.id } } });
    if (existing && (existing.status === "ACCEPTED" || existing.status === "DECLINED")) return { error: e.alreadyDecided };

    // A first offer on this request counts towards the vendor's daily limit.
    if (!existing && offersLeftToday(vendor.level, await offersSentToday(vendor.id, new Date(), tx)) === 0) {
      return { error: dailyOffersMessage(vendor.level) };
    }

    const takesSlot = !existing || existing.status === "WITHDRAWN";
    if (takesSlot) {
      const active = await tx.offer.count({ where: { requestId, status: "ACTIVE" } });
      if (active >= MAX_OFFERS_PER_REQUEST) return { error: e.full };
    }

    const offerListing = linked?.id ?? (await customListingFor(tx, vendor, request.locationId));
    const data = {
      listingId: offerListing,
      price,
      note,
      itinerary,
      itineraryFile: itineraryFile ?? Prisma.DbNull,
      status: "ACTIVE" as const,
    };
    if (existing) await tx.offer.update({ where: { id: existing.id }, data });
    else await tx.offer.create({ data: { ...data, requestId, vendorId: vendor.id } });
    return { updated: !takesSlot, previous: asStoredItinerary(existing?.itineraryFile) };
  });
  if ("error" in outcome) {
    if (newPdf) await deletePrivateDocument(newPdf.key);
    return { error: outcome.error };
  }
  // The old PDF goes once it is replaced or removed.
  if (outcome.previous && outcome.previous.key !== itineraryFile?.key) await deletePrivateDocument(outcome.previous.key);

  await notify(
    request.touristId,
    outcome.updated ? "offerUpdated" : "offerReceived",
    { name: vendor.displayName, price: formatPrice(price), trip: tripLabel(request) },
    `/requests/${requestId}`,
    request.contactPhone,
  );
  return {};
}

export async function askQuestionFor(vendor: Vendor, requestId: string, fd: FormData): Promise<FormState> {
  if (vendor.verificationStatus !== "APPROVED") return { error: e.notApproved };
  const request = await visibleRequest(vendor, requestId);
  if (!request) return { error: e.notVisible };
  if (!acceptsOffers(request, new Date())) return { error: e.questionsClosed };
  if (!(await rateLimit(`question:${vendor.id}`, 10, 3600))) return { error: t.auth.errors.tooMany };

  const question = String(fd.get("question") ?? "").trim();
  if (question.length < QUESTION_MIN || question.length > QUESTION_MAX) return { fieldErrors: { question: e.question(QUESTION_MIN, QUESTION_MAX) } };
  if (hasContactDetails(question)) return { fieldErrors: { question: e.contact } };

  const asked = await prisma.requestQuestion.count({ where: { requestId, vendorId: vendor.id } });
  if (asked >= MAX_QUESTIONS_PER_VENDOR) return { error: e.questionLimit(MAX_QUESTIONS_PER_VENDOR) };

  await prisma.requestQuestion.create({ data: { requestId, vendorId: vendor.id, question } });
  await notify(request.touristId, "requestQuestion", { trip: tripLabel(request) }, `/requests/${requestId}#questions`);
  return {};
}

export async function answerQuestionFor(user: { id: string }, questionId: string, fd: FormData): Promise<FormState> {
  const question = await prisma.requestQuestion.findFirst({
    where: { id: questionId, request: { touristId: user.id } },
    include: { request: { include: { category: true, location: true } }, vendor: { select: { userId: true } } },
  });
  if (!question) return { error: e.stale };

  const answer = String(fd.get("answer") ?? "").trim();
  if (!answer || answer.length > ANSWER_MAX) return { fieldErrors: { answer: e.answer(ANSWER_MAX) } };
  if (hasContactDetails(answer)) return { fieldErrors: { answer: e.contact } };

  await prisma.requestQuestion.update({ where: { id: questionId }, data: { answer, answeredAt: new Date() } });
  await notify(question.vendor.userId, "questionAnswered", { trip: tripLabel(question.request) }, `/vendor/requests/${question.requestId}#questions`);
  return {};
}

export async function withdrawOfferFor(vendor: { id: string }, offerId: string): Promise<FormState> {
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
  return {};
}
