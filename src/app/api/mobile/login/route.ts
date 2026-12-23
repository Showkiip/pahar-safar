import { checkCredentials } from "@/lib/credentials";
import { fail, me, ok } from "@/lib/mobile-api";
import { mobileUser, startMobileSession } from "@/lib/mobile-session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { isStaff } from "@/lib/permissions";
import { t } from "@/lib/strings";

// Sign-in from the app: email or phone and password, answered with a token the app
// keeps in the phone's secure storage.
export async function POST(request: Request) {
  const e = t.auth.errors;
  const ip = await clientIp();
  if (!(await rateLimit(`mobile-login-ip:${ip}`, 100, 15 * 60))) return fail(429, e.tooMany);
  let body: { identifier?: unknown; password?: unknown } = {};
  try {
    body = await request.json();
  } catch {}
  const identifier = String(body.identifier ?? "").slice(0, 200);
  // Per account AND address, so someone else's tries cannot block the owner's phone.
  if (!(await rateLimit(`mobile-login-id:${ip}:${identifier.toLowerCase()}`, 20, 15 * 60))) return fail(429, e.tooMany);

  const result = await checkCredentials(identifier, String(body.password ?? ""), ip);
  // The app has no staff tools and no code step: staff sign in on the website, with
  // their authenticator code. Asked only once the password is known to be right.
  if ((!result.ok && result.reason === "needCode") || (result.ok && isStaff(result.user.role))) {
    return fail(403, t.twoFactor.staffOnApp);
  }
  if (!result.ok) {
    const message = result.reason === "locked" ? t.mobile.lockedShort : result.reason === "suspended" ? e.suspended : e.invalidLogin;
    return fail(401, message);
  }
  const token = await startMobileSession(result.user.id);
  const user = await mobileUser(new Request(request.url, { headers: { authorization: `Bearer ${token}` } }));
  if (!user) return fail(401, e.invalidLogin);
  return ok({ token, user: me(user) });
}
