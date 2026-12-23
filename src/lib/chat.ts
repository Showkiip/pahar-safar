import type { ConversationKind, OfferStatus } from "@prisma/client";
import { prisma } from "./db";
import { formatDate, formatPrice } from "./format";
import { asChatAttachments } from "./chat-attachments";
import { t } from "./strings";
import { requestsForVendor, requestTitle, tripLabel } from "./trip-request-queries";
import { acceptsOffers, canAcceptOffers } from "./trip-requests";

// Who takes part in a conversation and what it is about. Worked out from the booking,
// offer or team link each time, so a cancelled booking or ended team link is seen at once.
export type ChatContext = {
  kind: ConversationKind;
  refId: string;
  // The two people in the conversation: [tourist or company, vendor or member].
  userIds: [string, string];
  names: Record<string, string>;
  title: string;
  subtitle: string;
  // Where each person goes to see the booking, offer or team.
  links: Record<string, string>;
  // Phone numbers and emails only after the booking is confirmed.
  contactAllowed: boolean;
  // Sending stops when the team link ends; reading never does.
  open: boolean;
  // Trip request chats: the trip, shown at the top of the conversation.
  about?: ChatAbout;
  // Trip request chats: whether the vendor has an offer on it and the traveller has written.
  vendorUserId?: string;
  vendorHasOffer?: boolean;
};

export type ChatAbout = {
  requestId: string;
  title: string;
  dates: string;
  people: number;
  budget: string | null;
  offer: { price: string; status: string; code: OfferStatus } | null;
};

export function requestChatRef(requestId: string, vendorId: string) {
  return `${requestId}.${vendorId}`;
}

function parseRequestRef(refId: string) {
  const [requestId, vendorId, extra] = refId.split(".");
  return requestId && vendorId && extra === undefined ? { requestId, vendorId } : null;
}

async function requestChatContext(refId: string): Promise<ChatContext | null> {
  const ref = parseRequestRef(refId);
  if (!ref) return null;
  const [request, vendor] = await Promise.all([
    prisma.tripRequest.findUnique({
      where: { id: ref.requestId },
      select: {
        id: true,
        status: true,
        expiresAt: true,
        startDate: true,
        endDate: true,
        people: true,
        budget: true,
        tourist: { select: { id: true, name: true } },
        category: { select: { key: true } },
        location: { select: { name: true } },
        offers: { where: { vendorId: ref.vendorId }, select: { status: true, price: true } },
      },
    }),
    prisma.vendor.findUnique({ where: { id: ref.vendorId }, select: { userId: true, displayName: true } }),
  ]);
  if (!request || !vendor) return null;
  const offer = request.offers[0] ?? null;
  const now = new Date();
  const liveOffer = offer && (offer.status === "ACCEPTED" || (offer.status === "ACTIVE" && canAcceptOffers(request, now)));
  const tourist = request.tourist;
  return {
    kind: "REQUEST",
    refId,
    userIds: [tourist.id, vendor.userId],
    names: { [tourist.id]: tourist.name, [vendor.userId]: vendor.displayName },
    title: tripLabel(request),
    subtitle: offer && offer.status !== "WITHDRAWN" ? `${t.chat.offerOf(formatPrice(offer.price))} · ${t.requests.offerStatus[offer.status]}` : t.chat.kinds.REQUEST,
    links: { [tourist.id]: `/requests/${request.id}`, [vendor.userId]: `/vendor/requests/${request.id}` },
    contactAllowed: offer?.status === "ACCEPTED",
    // Open while the request takes offers, and after that while this vendor's offer can still be booked.
    open: acceptsOffers(request, now) || !!liveOffer,
    about: {
      requestId: request.id,
      title: requestTitle(request),
      dates: `${formatDate(request.startDate)} – ${formatDate(request.endDate)}`,
      people: request.people,
      budget: request.budget ? formatPrice(request.budget) : null,
      offer: offer && offer.status !== "WITHDRAWN" ? { price: formatPrice(offer.price), status: t.requests.offerStatus[offer.status], code: offer.status } : null,
    },
    vendorUserId: vendor.userId,
    vendorHasOffer: offer?.status === "ACTIVE" || offer?.status === "ACCEPTED",
  };
}

export async function chatContext(kind: ConversationKind, refId: string): Promise<ChatContext | null> {
  if (kind === "REQUEST") return requestChatContext(refId);
  if (kind === "BOOKING") {
    const b = await prisma.booking.findUnique({
      where: { id: refId },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        confirmedAt: true,
        tourist: { select: { id: true, name: true } },
        listing: { select: { title: true, vendor: { select: { userId: true, displayName: true } } } },
      },
    });
    if (!b) return null;
    const vendorUser = b.listing.vendor.userId;
    return {
      kind,
      refId,
      userIds: [b.tourist.id, vendorUser],
      names: { [b.tourist.id]: b.tourist.name, [vendorUser]: b.listing.vendor.displayName },
      title: b.listing.title,
      subtitle: `${t.chat.kinds.BOOKING} · ${formatDate(b.startDate)} – ${formatDate(b.endDate)}`,
      links: { [b.tourist.id]: "/bookings", [vendorUser]: `/vendor/bookings/${b.id}` },
      contactAllowed: b.confirmedAt !== null,
      open: true,
    };
  }

  if (kind === "OFFER") {
    const o = await prisma.offer.findUnique({
      where: { id: refId },
      select: {
        status: true,
        vendor: { select: { userId: true, displayName: true } },
        request: {
          select: {
            id: true,
            startDate: true,
            tourist: { select: { id: true, name: true } },
            category: { select: { key: true } },
            location: { select: { name: true } },
          },
        },
      },
    });
    if (!o) return null;
    const tourist = o.request.tourist;
    return {
      kind,
      refId,
      userIds: [tourist.id, o.vendor.userId],
      names: { [tourist.id]: tourist.name, [o.vendor.userId]: o.vendor.displayName },
      title: tripLabel(o.request),
      subtitle: t.chat.kinds.OFFER,
      links: { [tourist.id]: `/requests/${o.request.id}`, [o.vendor.userId]: `/vendor/requests/${o.request.id}` },
      contactAllowed: o.status === "ACCEPTED",
      open: true,
    };
  }

  const m = await prisma.membership.findUnique({
    where: { id: refId },
    select: {
      status: true,
      role: true,
      company: { select: { userId: true, displayName: true } },
      member: { select: { userId: true, displayName: true } },
    },
  });
  if (!m) return null;
  return {
    kind,
    refId,
    userIds: [m.company.userId, m.member.userId],
    names: { [m.company.userId]: m.company.displayName, [m.member.userId]: m.member.displayName },
    title: t.chat.teamTitle,
    subtitle: `${t.chat.kinds.TEAM} · ${t.accounts.memberRoles[m.role]}`,
    links: { [m.company.userId]: "/vendor/team", [m.member.userId]: "/vendor/team" },
    contactAllowed: true,
    open: m.status === "ACTIVE",
  };
}

export function otherParty(context: ChatContext, userId: string) {
  const other = context.userIds.find((id) => id !== userId) ?? context.userIds[1];
  return { id: other, name: context.names[other] ?? "" };
}

// Finds or starts the one conversation for this booking, offer or team link. Only the
// two people involved may open it.
export async function openConversation(userId: string, kind: ConversationKind, refId: string) {
  const context = await chatContext(kind, refId);
  if (!context || !context.userIds.includes(userId)) return null;
  if (context.userIds[0] === context.userIds[1]) return null;
  if (kind === "TEAM" && !context.open) return null;
  if (kind === "REQUEST" && !(await mayStartRequestChat(userId, context))) return null;

  const conversation = await prisma.conversation.upsert({
    where: { kind_refId: { kind, refId } },
    create: { kind, refId, members: { create: context.userIds.map((id) => ({ userId: id })) } },
    update: {},
    select: { id: true },
  });
  return conversation.id;
}

// A vendor may start a chat about a request they can see and offer on, or one they
// already offered on. A traveller may write to a vendor who has offered or written.
async function mayStartRequestChat(userId: string, context: ChatContext) {
  const existing = await prisma.conversation.findUnique({ where: { kind_refId: { kind: "REQUEST", refId: context.refId } }, select: { id: true } });
  if (existing) return true;
  const ref = parseRequestRef(context.refId);
  if (!ref) return false;
  if (userId === context.userIds[0]) {
    return (await prisma.offer.count({ where: { requestId: ref.requestId, vendorId: ref.vendorId, status: { not: "WITHDRAWN" } } })) > 0;
  }
  if (context.vendorHasOffer) return true;
  const vendor = await prisma.vendor.findUnique({
    where: { id: ref.vendorId },
    select: { id: true, userId: true, providerType: true, verificationStatus: true },
  });
  if (!vendor || vendor.userId !== userId || vendor.verificationStatus !== "APPROVED" || !context.open) return false;
  const match = await requestsForVendor(vendor);
  return !!match && (await prisma.tripRequest.count({ where: { id: ref.requestId, status: "OPEN", ...match } })) > 0;
}

// The conversation, if this person is in it.
export async function memberConversation(conversationId: string, userId: string) {
  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: { conversation: true },
  });
  return member?.conversation ?? null;
}

export async function markRead(conversationId: string, userId: string) {
  await prisma.conversationMember.updateMany({ where: { conversationId, userId }, data: { lastReadAt: new Date() } });
}

// Messages from others that arrived after this person last opened each conversation.
export async function unreadMessages(userId: string) {
  const rows = await prisma.$queryRaw<{ n: bigint }[]>`
    SELECT COUNT(*) AS n
    FROM \`Message\` m
    JOIN \`ConversationMember\` cm ON cm.conversationId = m.conversationId
    WHERE cm.userId = ${userId}
      AND m.senderId <> ${userId}
      AND (cm.lastReadAt IS NULL OR m.createdAt > cm.lastReadAt)`;
  return Number(rows[0]?.n ?? 0);
}

export type ChatMessage = {
  id: string;
  mine: boolean;
  body: string;
  attachments: { url: string; name: string; type: string; size: number }[];
  createdAt: string;
};

export function toChatMessage(
  message: { id: string; senderId: string; body: string; attachments: unknown; createdAt: Date },
  viewerId: string,
): ChatMessage {
  return {
    id: message.id,
    mine: message.senderId === viewerId,
    body: message.body,
    attachments: asChatAttachments(message.attachments).map((a, i) => ({
      url: `/api/chat/files/${message.id}/${i}`,
      name: a.name,
      type: a.type,
      size: a.size,
    })),
    createdAt: message.createdAt.toISOString(),
  };
}

const PAGE = 100;

// The latest messages, oldest first.
export async function recentMessages(conversationId: string, viewerId: string) {
  const rows = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: PAGE,
  });
  return rows.reverse().map((m) => toChatMessage(m, viewerId));
}

export async function messagesAfter(conversationId: string, viewerId: string, after: Date) {
  const rows = await prisma.message.findMany({
    where: { conversationId, createdAt: { gt: after } },
    orderBy: { createdAt: "asc" },
    take: PAGE,
  });
  return rows.map((m) => toChatMessage(m, viewerId));
}

export type InboxItem = {
  id: string;
  title: string;
  subtitle: string;
  other: string;
  preview: string;
  lastMessageAt: Date;
  unread: number;
};

// This person's conversations, newest activity first, with unread counts.
export async function inbox(userId: string): Promise<InboxItem[]> {
  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    orderBy: { conversation: { lastMessageAt: "desc" } },
    take: 100,
    include: {
      conversation: {
        include: { messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, attachments: true, senderId: true } } },
      },
    },
  });
  const counts = await prisma.$queryRaw<{ conversationId: string; n: bigint }[]>`
    SELECT m.conversationId, COUNT(*) AS n
    FROM \`Message\` m
    JOIN \`ConversationMember\` cm ON cm.conversationId = m.conversationId
    WHERE cm.userId = ${userId}
      AND m.senderId <> ${userId}
      AND (cm.lastReadAt IS NULL OR m.createdAt > cm.lastReadAt)
    GROUP BY m.conversationId`;
  const unread = new Map(counts.map((c) => [c.conversationId, Number(c.n)]));

  const items = await Promise.all(
    memberships.map(async ({ conversation }) => {
      const last = conversation.messages[0];
      // A trip request chat shows up once someone has written in it.
      if (!last && conversation.kind === "REQUEST") return null;
      const context = await chatContext(conversation.kind, conversation.refId);
      if (!context) return null;
      const files = last ? asChatAttachments(last.attachments).length : 0;
      const text = last ? last.body || `${t.chat.file} (${files})` : t.chat.noMessages;
      return {
        id: conversation.id,
        title: context.title,
        subtitle: context.subtitle,
        other: otherParty(context, userId).name,
        preview: last && last.senderId === userId ? `${t.chat.you}: ${text}` : text,
        lastMessageAt: conversation.lastMessageAt,
        unread: unread.get(conversation.id) ?? 0,
      };
    }),
  );
  return items.filter((item): item is InboxItem => item !== null);
}
