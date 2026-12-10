// Password and email rules for sign-up. Pure, so they can be unit tested.

export const PASSWORD_MIN = 10;
// bcrypt only uses the first 72 bytes.
export const PASSWORD_MAX = 72;

// The most used passwords, plus local favourites. Lower case; checked without digits
// and symbols at the end, so "Pakistan123!" is caught too.
const COMMON = new Set([
  "password", "passw0rd", "qwerty", "qwertyuiop", "abc123", "letmein", "welcome", "admin", "iloveyou",
  "monkey", "dragon", "football", "baseball", "sunshine", "princess", "master", "shadow", "superman",
  "trustno1", "123456", "1234567890", "pakistan", "lahore", "karachi", "islamabad", "hunza", "skardu",
  "gilgit", "paharsafar", "pahar", "cricket", "allah", "bismillah",
]);

export function passwordProblem(password: string, personal: string[] = []): "length" | "tooLong" | "mix" | "common" | "personal" | null {
  if (password.length < PASSWORD_MIN) return "length";
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) return "tooLong";
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) return "mix";
  const core = password.toLowerCase().replace(/[\d\W_]+$/u, "").replace(/^[\d\W_]+/u, "");
  if (COMMON.has(core) || COMMON.has(password.toLowerCase()) || /^(.)\1+$/.test(password) || /^(?:0123456789|1234567890|abcdefghij)/i.test(password)) {
    return "common";
  }
  // Not the person's own name or email, which others can guess.
  const lower = password.toLowerCase();
  // Each word counts on its own, so "Ayesha Khan" or "ayesha.k@…" blocks "ayesha2026!".
  const words = personal.flatMap((text) => text.toLowerCase().split(/[^\p{L}\d]+/u));
  if (words.some((w) => w.length >= 4 && lower.includes(w))) return "personal";
  return null;
}

// Throwaway inboxes used to make fake accounts. Not complete, but it stops the usual ones.
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com", "tempmail.com",
  "temp-mail.org", "yopmail.com", "trashmail.com", "getnada.com", "dispostable.com", "maildrop.cc", "throwawaymail.com",
  "fakeinbox.com", "mintemail.com", "mohmal.com", "emailondeck.com", "tempmailo.com", "moakt.com", "mailnesia.com",
]);

export function isDisposableEmail(email: string) {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return DISPOSABLE.has(domain) || [...DISPOSABLE].some((d) => domain.endsWith(`.${d}`));
}

export function emailLocalPart(email: string) {
  return email.split("@")[0] ?? "";
}
