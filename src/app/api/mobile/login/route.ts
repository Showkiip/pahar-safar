import { checkCredentials } from "@/lib/credentials";
import { fail, me, ok } from "@/lib/mobile-api";
import { mobileUser, startMobileSession } from "@/lib/mobile-session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { t } from "@/lib/strings";

// Sign-in from the app: email or phone and password, answered with a token the app
// keeps in the phone's secure storage.
export async function POST(request: Request) {
  const e = t.auth.errors;
  if (!(await rateLimit(`mobile-login-ip:${await clientIp()}`, 100, 15 * 60))) return fail(429, e.tooMany);
  let body: { identifier?: unknown; password?: unknown } = {};
  try {
    body = await request.json();
  } catch {}
  const identifier = String(body.identifier ?? "").slice(0, 200);
  if (!(await rateLimit(`mobile-login-id:${identifier.toLowerCase()}`, 20, 15 * 60))) return fail(429, e.tooMany);

  const result = await checkCredentials(identifier, String(body.password ?? ""));
  if (!result.ok) {
    const message = result.reason === "locked" ? t.mobile.lockedShort : result.reason === "suspended" ? e.suspended : e.invalidLogin;
    return fail(401, message);
  }
  const token = await startMobileSession(result.user.id);
  const user = await mobileUser(new Request(request.url, { headers: { authorization: `Bearer ${token}` } }));
  if (!user) return fail(401, e.invalidLogin);
  return ok({ token, user: me(user) });
}
