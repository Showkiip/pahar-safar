// Reported problems: the traveller reports, staff read the chat and resolve.
// Shared by the website's actions and the mobile API.
import type { ConversationKind } from "@prisma/client";
import { autoCompleteCutoff } from "./booking-done";
import { requestChatRef } from "./chat";
import { asChatAttachments } from "./chat-attachments";
import { prisma } from "./db";
import {
  bookingAfterResolution,
  canReportProblem,
  DISPUTE_REASON_MAX,
  DISPUTE_REASON_MIN,
  parseOutcome,
  reportReasonError,
  RESOLUTION_NOTE_MAX,
  RESOLUTION_NOTE_MIN,
  resolutionNoteError,
} from "./disputes";
import type { FormState } from "./form";
import { notify, notifyAdmins, notifyTourist, notifyVendorOf } from "./notifications";
import { t } from "./strings";

const e = t.booking.errors;

// The traveller reports a problem on a trip the vendor marked done. The booking moves to
// DISPUTED in the same step that records the report, so it can no longer complete on
// its own, even if the 7 days run out a moment later.
export async function reportProblemFor(user: { id: string; name: string }, bookingId: string, fd: FormData): Promise<FormState> {
  const reason = String(fd.get("reason") ?? "").trim();
  if (reportReasonError(reason)) return { fieldErrors: { reason: e.reportReason(DISPUTE_REASON_MIN, DISPUTE_REASON_MAX) } };

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, touristId: user.id },
    select: { status: true, vendorDoneAt: true, listing: { select: { title: true } } },
  });
  if (!booking) return { error: e.stale };
  const now = new Date();
  if (!canReportProblem(booking, now)) return { error: e.cannotReport };

  const dispute = await prisma.$transaction(async (tx) => {
    const { count } = await tx.booking.updateMany({
      where: { id: bookingId, touristId: user.id, status: "CONFIRMED", vendorDoneAt: { gt: autoCompleteCutoff(now) } },
      data: { status: "DISPUTED" },
    });
    if (count !== 1) return null;
    return tx.dispute.create({ data: { bookingId, openedById: user.id, reason }, select: { id: true } });
  });
  if (!dispute) return { error: e.cannotReport };

  await notifyTourist(bookingId, "disputeReceived");
  await notifyVendorOf(bookingId, "disputeOpenedVendor", {});
  await notifyAdmins("disputeNew", { name: user.name, listing: booking.listing.title }, `/admin/disputes/${dispute.id}`, "disputes.manage");
  return {};
}

class Stale extends Error {}

// Staff close a dispute as completed or cancelled, with a note both sides see. Only
// once: a second click, or two staff at the same time, finds it already resolved.
export async function resolveDisputeFor(staff: { id: string }, disputeId: string, outcomeValue: unknown, fd: FormData): Promise<FormState> {
  const d = t.admin.disputeAdmin;
  const outcome = parseOutcome(outcomeValue);
  if (!outcome) return { error: t.admin.stale };
  const note = String(fd.get("reason") ?? "").trim();
  if (resolutionNoteError(note)) return { fieldErrors: { reason: d.noteError(RESOLUTION_NOTE_MIN, RESOLUTION_NOTE_MAX) } };

  const now = new Date();
  let bookingId: string;
  try {
    bookingId = await prisma.$transaction(async (tx) => {
      const dispute = await tx.dispute.findUnique({ where: { id: disputeId }, select: { bookingId: true } });
      if (!dispute) throw new Stale();
      const closed = await tx.dispute.updateMany({
        where: { id: disputeId, outcome: null },
        data: { outcome, note, resolvedById: staff.id, resolvedAt: now },
      });
      const moved = await tx.booking.updateMany({
        where: { id: dispute.bookingId, status: "DISPUTED" },
        data: bookingAfterResolution(outcome, note, now),
      });
      if (closed.count !== 1 || moved.count !== 1) throw new Stale(); // rolls both back
      return dispute.bookingId;
    });
  } catch (error) {
    if (error instanceof Stale) return { error: t.admin.stale };
    throw error;
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { touristId: true, contactPhone: true, listing: { select: { title: true, vendor: { select: { userId: true } } } } },
  });
  if (booking) {
    const type = outcome === "COMPLETED" ? "disputeResolvedCompleted" : "disputeResolvedCancelled";
    const params = { listing: booking.listing.title, reason: note };
    await notify(booking.touristId, type, params, "/bookings", booking.contactPhone);
    await notify(booking.listing.vendor.userId, type, params, `/vendor/bookings/${bookingId}`);
  }
  return {};
}

// The conversations a booking can have: about the booking itself, and, when it came from
// a trip request offer, the request chat (or an older chat about the offer).
function bookingChats(booking: { id: string; offerId: string | null; offer: { requestId: string; vendorId: string } | null }) {
  const refs: { kind: ConversationKind; refId: string }[] = [{ kind: "BOOKING", refId: booking.id }];
  if (booking.offerId) refs.push({ kind: "OFFER", refId: booking.offerId });
  if (booking.offer) refs.push({ kind: "REQUEST", refId: requestChatRef(booking.offer.requestId, booking.offer.vendorId) });
  return refs;
}

export type DisputeMessage = {
  id: string;
  sender: string;
  fromTraveller: boolean;
  body: string;
  createdAt: Date;
  attachments: { url: string; name: string }[];
};

// Every message between the traveller and the vendor about this booking, oldest first,
// for staff deciding a dispute. Capped so a long chat cannot slow the page down.
export async function disputeMessages(bookingId: string, limit = 300): Promise<DisputeMessage[]> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { id: true, touristId: true, offerId: true, offer: { select: { requestId: true, vendorId: true } } },
  });
  if (!booking) return [];
  const rows = await prisma.message.findMany({
    where: { conversation: { OR: bookingChats(booking) } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, senderId: true, body: true, attachments: true, createdAt: true, sender: { select: { name: true } } },
  });
  return rows.reverse().map((m) => ({
    id: m.id,
    sender: m.sender.name,
    fromTraveller: m.senderId === booking.touristId,
    body: m.body,
    createdAt: m.createdAt,
    attachments: asChatAttachments(m.attachments).map((a, i) => ({ url: `/api/chat/files/${m.id}/${i}`, name: a.name })),
  }));
}

// Whether a conversation belongs to a booking with a reported problem, so staff handling
// disputes may open its photos and PDFs. Other chats stay private to the two people.
export async function conversationHasDispute(conversationId: string) {
  const conversation = await prisma.conversation.findUnique({ where: { id: conversationId }, select: { kind: true, refId: true } });
  if (!conversation) return false;
  let where: { id: string } | { offerId: string } | { offer: { requestId: string; vendorId: string } } | null = null;
  if (conversation.kind === "BOOKING") where = { id: conversation.refId };
  else if (conversation.kind === "OFFER") where = { offerId: conversation.refId };
  else if (conversation.kind === "REQUEST") {
    const [requestId, vendorId] = conversation.refId.split(".");
    if (requestId && vendorId) where = { offer: { requestId, vendorId } };
  }
  if (!where) return false;
  const count = await prisma.dispute.count({ where: { booking: where } });
  return count > 0;
}
