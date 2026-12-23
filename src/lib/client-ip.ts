import { isIP } from "node:net";

// Picks the visitor's address from the request headers on Hostinger.
//
// Hostinger's proxy sets X-Real-IP to the address it received the request from, and adds
// that same address as the LAST entry of X-Forwarded-For. Everything earlier in
// X-Forwarded-For was sent by the visitor (or proxies we do not control) and can be made
// up, so it is never used. CF-Connecting-IP is ignored too: Hostinger strips it because
// any client could send it.
//
// If Cloudflare is ever put in front of Hostinger, these headers hold Cloudflare's address
// instead, and limits become per Cloudflare edge; this function would then need to trust
// Cloudflare's header, and only for requests that come from Cloudflare's ranges.
export function pickClientIp(get: (name: string) => string | null | undefined): string {
  const real = normalize(get("x-real-ip"));
  if (real) return real;
  const forwarded = get("x-forwarded-for")?.split(",") ?? [];
  const last = normalize(forwarded[forwarded.length - 1]);
  return last ?? "unknown";
}

// A valid IPv4 or IPv6 address, without a port or brackets; anything else is dropped,
// so a junk header cannot create endless rate-limit keys.
function normalize(raw: string | null | undefined): string | null {
  let value = raw?.trim();
  if (!value) return null;
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(value);
  if (bracketed) value = bracketed[1];
  else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(value)) value = value.slice(0, value.lastIndexOf(":"));
  return isIP(value) ? value.toLowerCase() : null;
}
