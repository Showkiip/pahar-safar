import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Authenticator-app codes (TOTP, RFC 6238): 6 digits, a new one every 30 seconds, made
// from a shared key with HMAC-SHA1. This is what Google Authenticator, Microsoft
// Authenticator, 1Password and the rest expect by default.
export const TOTP_DIGITS = 6;
export const TOTP_PERIOD = 30;
// Codes from one step before or after are accepted too, for a phone clock that is a little off.
export const TOTP_DRIFT_STEPS = 1;
export const BACKUP_CODE_COUNT = 10;

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error("Not a base32 key");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

// A new random key: 20 bytes, as RFC 4226 recommends.
export function newTotpKey(): Buffer {
  return randomBytes(20);
}

export function totpStep(now: number) {
  return Math.floor(now / 1000 / TOTP_PERIOD);
}

export function totpCode(key: Buffer, step: number, digits = TOTP_DIGITS): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(binary).padStart(digits, "0");
}

// The step the code belongs to, or null. A step at or before `lastStep` is refused, so a
// code that was already used (or an older one) cannot be used again.
export function verifyTotp(key: Buffer, rawCode: string, now: number, lastStep: number | null): number | null {
  const code = rawCode.replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return null;
  const current = totpStep(now);
  for (let delta = -TOTP_DRIFT_STEPS; delta <= TOTP_DRIFT_STEPS; delta++) {
    const step = current + delta;
    if (lastStep !== null && step <= lastStep) continue;
    if (timingSafeEqual(Buffer.from(totpCode(key, step)), Buffer.from(code))) return step;
  }
  return null;
}

// The link an authenticator app reads from the QR code.
export function otpauthUrl(account: string, key: Buffer, issuer = "Pahar Safar") {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({ secret: base32Encode(key), issuer, algorithm: "SHA1", digits: String(TOTP_DIGITS), period: String(TOTP_PERIOD) });
  return `otpauth://totp/${label}?${params}`;
}

// Backup codes: 10 characters from an alphabet without look-alikes (no 0/O, 1/I/L),
// shown as two groups of five, like "K7QX2-MRP9D". About 50 bits each.
const BACKUP_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function newBackupCodes(count = BACKUP_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(10);
    const chars = Array.from(bytes, (b) => BACKUP_ALPHABET[b % BACKUP_ALPHABET.length]).join("");
    return `${chars.slice(0, 5)}-${chars.slice(5)}`;
  });
}

// Spaces, dashes and case do not matter when a backup code is typed in.
export function normalizeBackupCode(raw: string) {
  return raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
}

export function looksLikeBackupCode(raw: string) {
  return /^[2-9A-HJKMNP-Z]{10}$/.test(normalizeBackupCode(raw));
}

// Backup codes are random and long, so a plain SHA-256 is enough (no slow hash needed).
export function hashBackupCode(raw: string) {
  return createHash("sha256").update(normalizeBackupCode(raw)).digest("hex");
}
