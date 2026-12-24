import { after } from "next/server";
import type { Role } from "@prisma/client";
import { prisma } from "./db";
import { can, ROLE_PERMISSIONS, type Permission } from "./permissions";
import { absoluteUrl } from "./seo";
import { t, type NotificationParams } from "./strings";

export type NotificationType = keyof typeof t.notifications.messages;

export function notificationText(type: string, params: unknown) {
  const build = t.notifications.messages[type as NotificationType];
  return build ? build((params ?? {}) as NotificationParams) : "";
}

const API_URL = process.env.WHATSAPP_API_URL ?? "https://graph.facebook.com/v21.0";

// Business-started WhatsApp messages must use a template approved by Meta.
async function sendWhatsApp(phone: string, text: string) {
  const response = await fetch(`${API_URL}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone.replace(/^\+/, ""),
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE ?? "pahar_update",
        language: { code: "en" },
        components: [{ type: "body", parameters: [{ type: "text", text }] }],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`WhatsApp returned ${response.status}`);
}

async function sendEmail(to: string, text: string) {
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  await transport.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject: t.notifications.emailSubject,
    text,
  });
}

async function deliver(id: string, phoneOverride?: string) {
  const row = await prisma.notification.findUnique({
    where: { id },
    include: { user: { select: { email: true, phone: true, notifyExternal: true, vendor: { select: { phone: true } } } } },
  });
  if (!row) return;

  const finish = (deliveryStatus: string, deliveryChannel: string | null, deliveryError: string | null = null) =>
    prisma.notification.update({ where: { id }, data: { deliveryStatus, deliveryChannel, deliveryError } });

  if (!row.user.notifyExternal) return finish("SKIPPED", null);

  const message = `${notificationText(row.type, row.params)} ${absoluteUrl(row.link)}`;
  const phone = phoneOverride ?? row.user.vendor?.phone ?? row.user.phone;
  const whatsappReady = Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
  const emailReady = Boolean(process.env.SMTP_URL && process.env.EMAIL_FROM);

  const channel = whatsappReady && phone ? "WHATSAPP" : emailReady && row.user.email ? "EMAIL" : null;
  if (!channel) return finish("SKIPPED", null);

  try {
    if (channel === "WHATSAPP") await sendWhatsApp(phone!, message);
    else await sendEmail(row.user.email!, message);
    await finish("SENT", channel);
  } catch (error) {
    await finish("FAILED", channel, String(error).slice(0, 200));
  }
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
