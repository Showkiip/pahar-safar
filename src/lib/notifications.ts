import { after } from "next/server";
import type { Role } from "@prisma/client";
import { prisma } from "./db";
import { can, ROLE_PERMISSIONS, type Permission } from "./permissions";
import { absoluteUrl } from "./seo";
import { mailReady, sendMail } from "./mail";
import { deliveryResult, type Attempt } from "./notification-delivery";
import { t, type NotificationParams } from "./strings";
import { WHATSAPP_TEMPLATES, emailSubject, templateName, templateParams, whatsappLanguage } from "./whatsapp-templates";

export type { NotificationType } from "./whatsapp-templates";
import type { NotificationType } from "./whatsapp-templates";

export function notificationText(type: string, params: unknown) {
  const build = t.notifications.messages[type as NotificationType];
  return build ? build((params ?? {}) as NotificationParams) : "";
}

const API_URL = process.env.WHATSAPP_API_URL ?? "https://graph.facebook.com/v21.0";

// Meta's error when the template is not approved in the language asked for.
const TEMPLATE_NOT_IN_LANGUAGE = 132001;

class WhatsAppError extends Error {
  constructor(
    readonly status: number,
    readonly code?: number,
    detail?: string,
  ) {
    super(`WhatsApp returned ${status}${code ? ` (${code}${detail ? `: ${detail}` : ""})` : ""}`);
  }
}

async function postTemplate(phone: string, type: NotificationType, values: string[], language: string) {
  const response = await fetch(`${API_URL}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone.replace(/^\+/, ""),
      type: "template",
      template: {
        name: templateName(type),
        language: { code: language },
        components: [{ type: "body", parameters: values.map((text) => ({ type: "text", text })) }],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) return;
  // Meta's error code and message say why (template not approved, wrong number, expired
  // token) and hold no personal details.
  const body = (await response.json().catch(() => null)) as { error?: { code?: number; message?: string } } | null;
  throw new WhatsAppError(response.status, body?.error?.code, body?.error?.message?.slice(0, 120));
}

// Business-started WhatsApp messages must use a template approved by Meta: each event
// has its own, listed in docs/whatsapp-templates.md. When the Urdu version of one is not
// approved yet, the English one is sent instead.
async function sendWhatsApp(phone: string, type: NotificationType, values: string[]) {
  const language = whatsappLanguage();
  try {
    await postTemplate(phone, type, values, language);
  } catch (error) {
    if (language === "en" || !(error instanceof WhatsAppError) || error.code !== TEMPLATE_NOT_IN_LANGUAGE) throw error;
    await postTemplate(phone, type, values, "en");
  }
}

function emailText(type: NotificationType, params: NotificationParams, link: string) {
  return `${notificationText(type, params)}\n\n${t.notifications.open}: ${link}\n\n${t.notifications.emailFooter}`;
}

async function attempt(channel: Attempt["channel"], send: () => Promise<unknown>): Promise<Attempt> {
  try {
    await send();
    return { channel };
  } catch (error) {
    return { channel, error: String(error).slice(0, 200) };
  }
}

// Sends the notification by WhatsApp and by email, each when it is set up and the
// person has a phone number or an email address. One failing does not stop the other.
// Exported for checking a real send by hand; the site goes through notify().
export async function deliver(id: string, phoneOverride?: string) {
  const row = await prisma.notification.findUnique({
    where: { id },
    include: { user: { select: { email: true, phone: true, notifyExternal: true, vendor: { select: { phone: true } } } } },
  });
  if (!row) return;
  const type = row.type as NotificationType;
  // An old row whose event no longer exists is left as NONE.
  if (!WHATSAPP_TEMPLATES[type]) return;

  const finish = (data: ReturnType<typeof deliveryResult>) => prisma.notification.update({ where: { id }, data });
  if (!row.user.notifyExternal) return finish(deliveryResult([]));

  const params = (row.params ?? {}) as NotificationParams;
  const link = absoluteUrl(row.link);
  const phone = phoneOverride ?? row.user.vendor?.phone ?? row.user.phone;
  const whatsappReady = Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

  const sends: Promise<Attempt>[] = [];
  if (whatsappReady && phone) sends.push(attempt("WHATSAPP", () => sendWhatsApp(phone, type, templateParams(type, params, link))));
  if (mailReady() && row.user.email) {
    const email = row.user.email;
    sends.push(attempt("EMAIL", () => sendMail(email, emailSubject(type, params), emailText(type, params, link))));
  }
  await finish(deliveryResult(await Promise.all(sends)));
}

// A notification problem must never fail the booking or approval that caused it,
// so errors stop here and sending happens after the response.
export async function notify(
  userId: string,
  type: NotificationType,
  params: NotificationParams,
  link: string,
  phone?: string,
) {
  try {
    // Someone who deleted their account gets nothing new.
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { deletedAt: true } });
    if (!user || user.deletedAt) return;
    const row = await prisma.notification.create({ data: { userId, type, params, link } });
    after(() => deliver(row.id, phone).catch((error) => console.error("Notification delivery failed", error)));
  } catch (error) {
    console.error("Could not create notification", error);
  }
}

async function bookingParties(bookingId: string) {
  return prisma.booking.findUnique({
    where: { id: bookingId },
    select: { touristId: true, contactPhone: true, listing: { select: { title: true, vendor: { select: { userId: true } } } } },
  });
}

export async function notifyTourist(bookingId: string, type: NotificationType) {
  const booking = await bookingParties(bookingId);
  if (booking) await notify(booking.touristId, type, { listing: booking.listing.title }, "/bookings", booking.contactPhone);
}

export async function notifyVendorOf(bookingId: string, type: NotificationType, params: NotificationParams) {
  const booking = await bookingParties(bookingId);
  if (booking) await notify(booking.listing.vendor.userId, type, { ...params, listing: booking.listing.title }, "/vendor/bookings");
}

// Tells every staff member whose role holds the permission, so moderators hear about
// the queues they work too.
export async function notifyAdmins(type: NotificationType, params: NotificationParams, link: string, permission: Permission) {
  const roles = (Object.keys(ROLE_PERMISSIONS) as Role[]).filter((role) => can(role, permission));
  const admins = await prisma.user.findMany({ where: { role: { in: roles } }, select: { id: true } });
  await Promise.all(admins.map((admin) => notify(admin.id, type, params, link)));
}
