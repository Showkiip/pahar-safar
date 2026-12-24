// One rule for spotting contact details in text people write before a booking exists:
// listings, trip requests, offers, questions and chat. Contact details are shared after
// booking, which keeps the booking, the payment and the review on the site.
//
// It looks for phone numbers (also spaced out, spelled as words in English or Roman
// Urdu, or with the letter O for zero), emails (also "ali at gmail dot com") and links.
// It prefers missing a clever trick over blocking an honest message, so prices, dates
// and counts pass. No database code here; contact-guard.ts logs what it blocks.

import { SITE_URL } from "./seo";

export type ContactKind = "PHONE" | "EMAIL" | "LINK";
export type ContactFound = { kind: ContactKind; found: string };

// Spelled digits. English, then Roman Urdu. "do" (2) is kept because people write it;
// on its own it is one digit, far from a phone number. "no" and "sat" are left out.
const DIGIT_WORDS: Record<string, string> = {
  zero: "0",
  sifar: "0",
  one: "1",
  aik: "1",
  ek: "1",
  two: "2",
  do: "2",
  three: "3",
  teen: "3",
  four: "4",
  chaar: "4",
  char: "4",
  five: "5",
  panch: "5",
  paanch: "5",
  six: "6",
  chay: "6",
  chhe: "6",
  chhay: "6",
  seven: "7",
  saat: "7",
  eight: "8",
  aath: "8",
  nine: "9",
  nau: "9",
};
const WORD_RE = new RegExp(`(?<![a-z])(${Object.keys(DIGIT_WORDS).join("|")})(?![a-z])`, "gi");
const REPEAT_RE = /(?<![a-z])(double|triple)[\s-]*(\d)/gi;

// Digit groups joined by spaces, dots, dashes, brackets or slashes, as phone numbers
// are usually written. Commas are not joiners, so "25,000 30,000" stays two prices.
const RUN_RE = /\+?\d+(?:[\s.\-()/_]{1,4}\d+)*/g;

// Turns Urdu and Arabic digits, full-width digits, spelled digits and O-for-zero into
// plain digits, and drops invisible characters used to break up a number.
export function digitsView(text: string) {
  let s = text
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  s = s.replace(WORD_RE, (w) => DIGIT_WORDS[w.toLowerCase()]);
  s = s.replace(REPEAT_RE, (_, times: string, d: string) => d.repeat(times.toLowerCase() === "double" ? 2 : 3));
  // An O between digits, or an O right before two digits, is a zero: "O3OO 1234567".
  s = s.replace(/(?<=\d)[oO]+(?![a-zA-Z])/g, (o) => "0".repeat(o.length));
  s = s.replace(/(?<=\d[\s-])[oO]+(?=[\s-]?\d)/g, (o) => "0".repeat(o.length));
  s = s.replace(/(?<![a-zA-Z])[oO](?=\d{2})/g, "0");
  return s;
}

function phoneIn(run: string): boolean {
  const groups = run.match(/\d+/g) ?? [];
  const digits = groups.join("");
  if (groups.some((g) => g.length >= 10)) return true;
  // Pakistani mobiles: 03xx, 92 3xx, 0092 3xx, or 3xx written in short groups.
  // Also inside a longer run, so a stray digit in front ("Room 5 0300 1234567") or after
  // does not hide it. A mobile number has at most 11 groups.
  for (let i = 0; i < groups.length; i++) {
    let joined = "";
    for (let j = i; j < Math.min(groups.length, i + 11); j++) {
      joined += groups[j] ?? "";
      if (joined.length > 13) break;
      if (/^(?:0|920?|00920?)3\d{9}$/.test(joined)) return true;
      // Without the 0 or 92, only at the start: "10.30 11.30 12.30" holds 3011301230.
      if (i === 0 && /^3\d{9}$/.test(joined) && (groups[0]?.length ?? 0) <= 4) return true;
    }
  }
  // Landlines (051 ...) and international numbers (+44 ..., 0044 ...).
  if (run.startsWith("+") && digits.length >= 9) return true;
  if (digits.startsWith("0") && digits.length >= 10) return true;
  // Digits written one at a time: "0 3 0 0 1 2 3 4 5 6 7", or spelled out. Lists of
  // times or dates ("10.30 11.30 12.30") have no single digits, so they pass.
  // Counting ("Day 1 2 3 … 10") and repeats ("do do do …") are not numbers.
  if (digits.length >= 9 && groups.every((g) => g.length <= 2) && groups.filter((g) => g.length === 1).length >= 5) {
    const n = groups.map(Number);
    const counting = n.every((x, i) => i === 0 || x === n[i - 1] + 1) || n.every((x, i) => i === 0 || x === n[i - 1] - 1);
    const repeating = n.every((x) => x === n[0]);
    return !counting && !repeating;
  }
  return false;
}

const AT = String.raw`(?:@|\s*[([{<]\s*at\s*[)\]}>]\s*|\s+at(?:\s*the\s*rate(?:\s*of)?)?\s+)`;
const DOT = String.raw`(?:\.|\s*[([{<]\s*dot\s*[)\]}>]\s*|\s+dot\s+)`;
const EMAIL_TLDS = "com|net|org|pk|edu|info|biz|uk|live";
const EMAIL_RES = [
  /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i,
  new RegExp(String.raw`[a-z0-9._%+-]+${AT}[a-z0-9-]+(?:${DOT}[a-z0-9-]+)*${DOT}(?:${EMAIL_TLDS})(?![a-z])`, "i"),
  // "@gmail" or "at gmail" without the .com, and "gmail dot com" on its own.
  /(?:@|\bat\s+the\s+rate\s+|[([{]\s*at\s*[)\]}]\s*)\s*(?:gmail|yahoo|hotmail|icloud|protonmail)\b/i,
  /\b(?:gmail|yahoo|hotmail|outlook|icloud|protonmail)\s*(?:\.|\bdot\b|[([{]\s*dot\s*[)\]}])\s*com\b/i,
];

// Top-level domains are matched in lower case (or all capitals), so a missing space
// after a full stop ("a great tour.Me and my wife") is not taken for a link.
const LINK_TLDS = "com|net|org|pk|info|biz|xyz|online|site|store|app|link|ly|me|io|co|ae|uk";
const LINK_RES = [
  /\bhttps?:\/\//i,
  /\bwww\s*(?:\.|\bdot\b)\s*[a-z0-9-]+/i,
  /\b(?:wa\.me|chat\.whatsapp\.com|t\.me|m\.me|fb\.me|bit\.ly|tinyurl\.com)\b/i,
  new RegExp(
    String.raw`\b[A-Za-z0-9][A-Za-z0-9-]*(?:\.[A-Za-z0-9-]+)*(?:\.|\s*[([{]\s*dot\s*[)\]}]\s*|\s+dot\s+)(?:${LINK_TLDS}|COM|NET|ORG|PK)(?![A-Za-z0-9])`,
  ),
  /\b(?:insta(?:gram)?|ig|facebook|fb|snap(?:chat)?|tiktok|telegram|twitter)\s*[:\-]?\s*@[a-z0-9._]{3,}/i,
];

// Our own website, from NEXT_PUBLIC_SITE_URL, without "www.". Links to it are allowed:
// they keep people on Pahar Safar.
// A bad setting must not take the site down, so then no link is allowed.
export const OWN_HOSTS = URL.canParse(SITE_URL) ? [new URL(SITE_URL).host.replace(/^www\./i, "")] : [];

// Only this much of a text is read. Every form limits its fields to less; this keeps a
// huge text sent by hand from tying up the server.
export const SCAN_MAX = 5000;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Removes the address part of links to our own site, so the link rules skip them. The
// path stays, so a link hidden in it is still caught. The host must stand alone:
// "evil.paharsafar.com" and "paharsafar.com.evil.io" are not ours.
function withoutOwnLinks(text: string, hosts: string[]) {
  if (hosts.length === 0) return text;
  const re = new RegExp(
    String.raw`(?<![A-Za-z0-9.@-])(?:https?:\/\/)?(?:www\.)?(?:${hosts.map(escapeRe).join("|")})(?![A-Za-z0-9-]|\.[A-Za-z0-9])`,
    "gi",
  );
  return text.replace(re, " ");
}

// Returns the first contact detail found, or null. Links to `ownHosts` (our website by
// default) are allowed; emails and phone numbers never are, even inside such a link.
export function findContact(text: string, ownHosts: string[] = OWN_HOSTS): ContactFound | null {
  if (!text) return null;
  text = text.slice(0, SCAN_MAX);
  const plain = text.normalize("NFKC").replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, "");
  for (const re of EMAIL_RES) {
    const m = plain.match(re);
    if (m) return { kind: "EMAIL", found: m[0].trim() };
  }
  const linkText = withoutOwnLinks(plain, ownHosts);
  for (const re of LINK_RES) {
    const m = linkText.match(re);
    if (m) return { kind: "LINK", found: m[0].trim() };
  }
  for (const run of digitsView(text).match(RUN_RE) ?? []) {
    if (phoneIn(run)) return { kind: "PHONE", found: run.replace(/[^\d+]/g, "") };
  }
  return null;
}

export function hasContactDetails(text: string, ownHosts?: string[]) {
  return findContact(text, ownHosts) !== null;
}

// The part of the text around what was found, at most `max` characters, so staff see it
// in context. Phones are found in plain digits, which may not appear in the text as
// written; then the excerpt starts at the beginning.
export function contactExcerpt(text: string, found: string, max = 500) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const room = max - 2;
  const at = Math.max(0, clean.indexOf(found));
  const start = Math.max(0, Math.min(at - 200, clean.length - room));
  // Never cut an emoji in half: MySQL refuses a lone half.
  const part = clean.slice(start, start + room).replace(/^[\uDC00-\uDFFF]/, "").replace(/[\uD800-\uDBFF]$/, "");
  return `${start > 0 ? "…" : ""}${part}${start + room < clean.length ? "…" : ""}`;
}
