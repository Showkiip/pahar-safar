import { t } from "./strings";
import { hasContactDetails } from "./contact-detection";

// Message rules shared by the server action and the tests. No database code here.

export const MESSAGE_MAX = 2000;
export const MAX_ATTACHMENTS = 3;
// Messages a person may send per minute, across all conversations.
export const MESSAGES_PER_MINUTE = 30;
// Before sending a price, a vendor may write this many messages until the traveller replies.
export const VENDOR_MESSAGES_BEFORE_REPLY = 3;
// New trip request chats a vendor may start per day without an offer.
export const NEW_CHATS_PER_DAY = 20;
// How often an open conversation checks for new messages, in milliseconds.
export const POLL_FAST = 4000;
export const POLL_WITH_REALTIME = 30000;

// Returns an error message, or null when the message can be sent. Before a booking
// is confirmed, contact details are kept out so the booking stays on the site.
export function checkMessage(body: string, fileCount: number, contactAllowed: boolean): string | null {
  if (!body && fileCount === 0) return t.chat.emptyMessage;
  if (body.length > MESSAGE_MAX) return t.chat.tooLong(MESSAGE_MAX);
  if (fileCount > MAX_ATTACHMENTS) return t.chat.tooManyFiles(MAX_ATTACHMENTS);
  if (!contactAllowed && hasContactDetails(body)) return t.contact.blocked;
  return null;
}

// Tidies whitespace without changing what the person wrote.
export function cleanBody(raw: string) {
  return raw.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
}

export function attachmentName(raw: string, type: string) {
  const ext = type === "application/pdf" ? "pdf" : type.split("/")[1] === "jpeg" ? "jpg" : type.split("/")[1] ?? "file";
  const base = raw.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[^\p{L}\p{N} ._()-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  // A file name is shown to the other side, so it must not carry contact details either.
  return `${base && !hasContactDetails(base) ? base : "file"}.${ext}`;
}

// Returns why a vendor must wait for the traveller, or null when they may write.
export function vendorMustWait(sentByVendor: number, travellerReplied: boolean, hasOffer: boolean): string | null {
  if (hasOffer || travellerReplied) return null;
  return sentByVendor >= VENDOR_MESSAGES_BEFORE_REPLY ? t.chat.waitForReply(VENDOR_MESSAGES_BEFORE_REPLY) : null;
}
