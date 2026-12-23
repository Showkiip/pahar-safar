import { createHmac, timingSafeEqual } from "node:crypto";

// Stops simple bots on public forms without a captcha:
// - a hidden "website" field that people never see, so any value means a bot;
// - a signed time stamp from when the page was rendered, so a form sent back within
//   a couple of seconds, or with a forged or very old stamp, is refused.

export const HONEYPOT_FIELD = "website";
export const STAMP_FIELD = "formStamp";
export const MIN_FILL_MS = 2_000;
export const MAX_AGE_MS = 6 * 3_600_000;

function sign(time: number, secret: string) {
  return createHmac("sha256", secret).update(`form:${time}`).digest("base64url");
}

export function makeStamp(now: number, secret: string) {
  return `${now}.${sign(now, secret)}`;
}

export function checkForm(fd: { get(name: string): unknown }, now: number, secret: string): "bot" | "fast" | "stale" | null {
  if (String(fd.get(HONEYPOT_FIELD) ?? "") !== "") return "bot";
  const [timeText, signature = ""] = String(fd.get(STAMP_FIELD) ?? "").split(".");
  const time = Number(timeText);
  if (!Number.isInteger(time)) return "bot";
  const expected = Buffer.from(sign(time, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "bot";
  if (now - time < MIN_FILL_MS) return "fast";
  if (now - time > MAX_AGE_MS) return "stale";
  return null;
}

export function formSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set.");
  return secret;
}
