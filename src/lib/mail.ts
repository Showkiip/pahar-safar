import { absoluteUrl } from "./seo";

export function mailReady() {
  return Boolean(process.env.SMTP_URL && process.env.EMAIL_FROM);
}

// Sends one email. Without a mail server in development, the message is printed to
// the server log and the link is handed back so the page can show it for testing.
// In production a missing mail server is an error, because people could not verify
// their email or reset their password.
export async function sendMail(to: string, subject: string, text: string, link?: string): Promise<{ devLink?: string }> {
  if (!mailReady()) {
    if (process.env.NODE_ENV === "production") {
      console.error("SMTP_URL and EMAIL_FROM are not set, so this email was not sent:", subject);
      return {};
    }
    console.info(`[mail to ${to}] ${subject}\n${text}`);
    return { devLink: link };
  }
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  await transport.sendMail({ from: process.env.EMAIL_FROM, to, subject, text });
  return {};
}

export function linkTo(path: string) {
  return absoluteUrl(path);
}
