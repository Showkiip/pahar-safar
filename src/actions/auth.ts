"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut, unstable_update } from "@/auth";
import { parseAccountType } from "@/lib/accounts";
import { deleteAccount } from "@/lib/account-deletion-service";
import { hasContactDetails } from "@/lib/contact-detection";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { checkForm, formSecret } from "@/lib/form-guard";
import { normalizeIdentifier, normalizePhone, safeCallback } from "@/lib/format";
import { linkTo, sendMail } from "@/lib/mail";
import { refreshVendor } from "@/lib/metrics";
import { notify } from "@/lib/notifications";
import { emailLocalPart, isDisposableEmail, passwordProblem } from "@/lib/passwords";
import { homeFor } from "@/lib/permissions";
import { codeTriesLeft, loginLockedFor, needsCodeStep } from "@/lib/credentials";
import { clearRateLimit, clientIp, rateLimit } from "@/lib/rate-limit";
import { getCurrentUser, requireUser } from "@/lib/session";
import { t } from "@/lib/strings";
import { consumeToken, issueToken, peekToken } from "@/lib/tokens";

const e = t.auth.errors;
const PERSON_NAME = /^[\p{L} .'-]{2,80}$/u;
const BUSINESS_NAME = /^[\p{L}\p{N} .,&'()-]{2,60}$/u;
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
const BCRYPT_COST = 12;
const DEV = process.env.NODE_ENV !== "production";

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "");

// Shared password check that turns a rule into its message.
function passwordError(password: string, personal: string[]) {
  const problem = passwordProblem(password, personal);
  const messages = { length: e.password, tooLong: e.passwordTooLong, mix: e.passwordMix, common: e.passwordCommon, personal: e.passwordPersonal };
  return problem ? messages[problem] : null;
}

async function guard(fd: FormData): Promise<FormState | null> {
  const problem = checkForm(fd, Date.now(), formSecret());
  if (!problem) return null;
  return { error: problem === "fast" ? e.formFast : problem === "stale" ? e.formStale : e.bot };
}

async function sendVerification(user: { id: string; email: string; name: string }) {
  const token = await issueToken(user.id, "VERIFY_EMAIL");
  const link = linkTo(`/verify-email?token=${token}`);
  return sendMail(
    user.email,
    t.auth.verifyTitle,
    `Hello ${user.name},\n\nConfirm your email for ${t.brand} by opening this link:\n${link}\n\nIt works for 24 hours. If you did not sign up, ignore this email.`,
    link,
  );
}

// ---------- Sign in ----------

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!(await rateLimit(`login-ip:${ip}`, 100, 15 * 60))) return { error: e.tooMany };

  const identifier = str(fd, "identifier");
  const where = normalizeIdentifier(identifier);
  // A locked account says so, but only after a wrong password locked it, so this does
  // not reveal which emails are registered to someone who has never tried them.
  const user = where
    ? await prisma.user.findUnique({
        where: "email" in where ? { email: where.email } : { phone: where.phone },
        select: { lockedUntil: true, suspendedAt: true, passwordHash: true },
      })
    : null;
  // Only the account-wide lock is checked here; the lock for this address is checked
  // with the password, in checkCredentials.
  if (user?.lockedUntil && user.lockedUntil > new Date()) return { error: e.locked };
  // Likewise, a suspended account only says so to someone who knows its password.
  if (user?.suspendedAt && (await bcrypt.compare(str(fd, "password").slice(0, 200), user.passwordHash))) return { error: e.suspended };

  // Staff with two-step sign-in: once the password is right, ask for the code on the
  // same page, without signing in yet.
  const code = str(fd, "code").trim().slice(0, 40);
  if (!code && (await needsCodeStep(identifier, str(fd, "password"), ip))) return { needCode: true };

  const requested = safeCallback(fd.get("callbackUrl"), "");
  try {
    // "/" means "no particular page", so people land on their own dashboard instead.
    await signIn("credentials", { identifier, password: str(fd, "password"), code, redirectTo: requested && requested !== "/" ? requested : "/after-login" });
  } catch (error) {
    if (error instanceof AuthError) {
      if (await loginLockedFor(identifier, ip)) return { error: e.locked };
      // A code was asked for, so the password was right: the code was not.
      if (code) return { needCode: true, fieldErrors: { code: (await codeTriesLeft(identifier, ip)) ? e.badCode : e.tooManyCodes } };
      return { error: e.invalidLogin };
    }
    throw error; // signIn signals success by throwing a redirect
  }
  return {};
}

// ---------- Sign up ----------

function readVendor(fd: FormData) {
  const displayName = str(fd, "displayName").trim();
  const type = parseAccountType(fd.get("accountType"));
  const fieldErrors: Record<string, string> = {};
  if (!BUSINESS_NAME.test(displayName)) fieldErrors.displayName = e.businessName;
  // The business name is public on every listing, so it cannot carry a phone number.
  // There is no account yet to log it against.
  else if (hasContactDetails(displayName)) fieldErrors.displayName = t.contact.blocked;
  if (!type) fieldErrors.accountType = e.accountType;
  return { fieldErrors, vendor: type ? { displayName: displayName.slice(0, 60), ...type } : null };
}

type VendorForm = ReturnType<typeof readVendor>;

async function createAccount(fd: FormData, vendorForm: VendorForm | null, redirectTo: string): Promise<FormState> {
  const blocked = await guard(fd);
  if (blocked) return blocked;
  const name = str(fd, "name").trim().replace(/\s+/g, " ");
  const email = str(fd, "email").trim().toLowerCase();
  const phoneRaw = str(fd, "phone").trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  const password = str(fd, "password");

  const fieldErrors: Record<string, string> = { ...vendorForm?.fieldErrors };
  if (!PERSON_NAME.test(name)) fieldErrors.name = e.name;
  if (!EMAIL.test(email) || email.length > 191) fieldErrors.email = e.email;
  else if (isDisposableEmail(email)) fieldErrors.email = e.disposable;
  if (phoneRaw && !phone) fieldErrors.phone = e.phone;
  const pwError = passwordError(password, [name, ...name.split(" "), emailLocalPart(email)]);
  if (pwError) fieldErrors.password = pwError;
  else if (password !== str(fd, "confirmPassword")) fieldErrors.confirmPassword = e.passwordMismatch;
  if (fd.get("terms") !== "on") fieldErrors.terms = e.terms;
  const vendor = vendorForm?.vendor ?? null;
  if (Object.keys(fieldErrors).length || (vendorForm && !vendor)) return { fieldErrors };
  // Counted only once the form is valid, so fixing a typo never uses up the limit.
  const ip = await clientIp();
  if (!(await rateLimit(`signup-ip:${ip}`, 20, 60 * 60))) return { error: e.tooMany };

  let user;
  try {
    user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash: await bcrypt.hash(password, BCRYPT_COST),
        role: vendor ? "VENDOR" : "TOURIST",
        ...(vendor && { vendor: { create: { ...vendor, phone } } }),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = String(error.meta?.target ?? "");
      return { fieldErrors: target.includes("phone") ? { phone: e.phoneTaken } : { email: e.taken } };
    }
    throw error;
  }

  const { devLink } = await sendVerification({ id: user.id, email, name });
  const next = `/verify-email?${new URLSearchParams({ sent: "1", next: redirectTo, ...(DEV && devLink ? { dev: devLink } : {}) })}`;
  try {
    await signIn("credentials", { identifier: email, password, redirectTo: next });
  } catch (error) {
    if (error instanceof AuthError) redirect("/login");
    throw error;
  }
  return {};
}

export async function signUpAction(_: FormState, fd: FormData): Promise<FormState> {
  return createAccount(fd, null, safeCallback(fd.get("callbackUrl"), "/account"));
}

export async function vendorSignUpAction(_: FormState, fd: FormData): Promise<FormState> {
  return createAccount(fd, readVendor(fd), "/verification");
}

export async function upgradeToVendorAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/become-a-vendor");
  if (user.role === "VENDOR") redirect("/vendor");
  if (user.role !== "TOURIST") return { error: t.common.somethingWrong };

  const { fieldErrors, vendor } = readVendor(fd);
  if (!vendor) return { fieldErrors };

  // An individual whose identity is already verified is approved straight away.
  const preApproved = user.kyc?.status === "APPROVED" && vendor.kind === "INDIVIDUAL";
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      role: "VENDOR",
      vendor: { create: { ...vendor, phone: user.phone, ...(preApproved && { verificationStatus: "APPROVED" as const }) } },
    },
    include: { vendor: { select: { id: true } } },
  });
  if (preApproved && updated.vendor) await refreshVendor(updated.vendor.id);
  await unstable_update({});
  // A company needs its business details checked, so an approved personal check is
  // not enough. An individual's existing check still covers them.
  redirect(preApproved ? "/vendor" : "/verification");
}

// ---------- Email confirmation ----------

export async function confirmEmailAction(token: string): Promise<FormState> {
  const ip = await clientIp();
  if (!(await rateLimit(`verify-ip:${ip}`, 20, 15 * 60))) return { error: e.tooMany };
  const userId = await consumeToken(token, "VERIFY_EMAIL");
  if (!userId) return { error: t.auth.verifyInvalid };
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  redirect("/verify-email?done=1");
}

export async function resendVerificationAction(): Promise<FormState> {
  const user = await requireUser("/verify-email");
  if (!user.email || user.emailVerifiedAt) redirect(homeFor(user.role));
  if (!(await rateLimit(`verify-resend:${user.id}`, 3, 60 * 60))) return { error: e.tooMany };
  const { devLink } = await sendVerification({ id: user.id, email: user.email, name: user.name });
  return { notice: t.auth.resent, devLink: DEV ? devLink : undefined };
}

// ---------- Forgotten password ----------

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const blocked = await guard(fd);
  if (blocked) return blocked;
  const email = str(fd, "email").trim().toLowerCase();
  if (!EMAIL.test(email)) return { fieldErrors: { email: e.email } };

  const ip = await clientIp();
  const allowed = (await rateLimit(`forgot-ip:${ip}`, 5, 15 * 60)) && (await rateLimit(`forgot-email:${email}`, 3, 60 * 60));
  if (!allowed) return { error: e.tooMany };

  // The same answer whether or not the email is registered, so the form cannot be used
  // to find out who has an account.
  const done: FormState = { notice: t.auth.forgotSent };
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (!user?.email) return done;

  const token = await issueToken(user.id, "RESET_PASSWORD");
  const link = linkTo(`/reset-password?token=${token}`);
  const { devLink } = await sendMail(
    user.email,
    t.auth.forgotTitle,
    `Hello ${user.name},\n\nSomeone asked to reset the password for your ${t.brand} account. To choose a new password, open:\n${link}\n\nIt works for 30 minutes. If this was not you, ignore this email and your password stays the same.`,
    link,
  );
  return { ...done, devLink: DEV ? devLink : undefined };
}

export async function resetPasswordAction(token: string, _: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!(await rateLimit(`reset-ip:${ip}`, 10, 15 * 60))) return { error: e.tooMany };

  const pending = await peekToken(token, "RESET_PASSWORD");
  if (!pending) return { error: t.auth.resetInvalid };
  const user = await prisma.user.findUnique({ where: { id: pending.userId } });
  if (!user) return { error: t.auth.resetInvalid };

  const password = str(fd, "password");
  const pwError = passwordError(password, [user.name, ...user.name.split(" "), emailLocalPart(user.email ?? "")]);
  if (pwError) return { fieldErrors: { password: pwError } };
  if (password !== str(fd, "confirmPassword")) return { fieldErrors: { confirmPassword: e.passwordMismatch } };
  if (await bcrypt.compare(password, user.passwordHash)) return { fieldErrors: { password: e.samePassword } };

  // Used up only once the new password is known to be acceptable.
  const userId = await consumeToken(token, "RESET_PASSWORD");
  if (userId !== user.id) return { error: t.auth.resetInvalid };

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(password, BCRYPT_COST),
      passwordChangedAt: new Date(),
      failedLogins: 0,
      lockedUntil: null,
      // Opening the link proves they control the inbox.
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
    },
  });
  await clearRateLimit(`forgot-email:${user.email}`);
  await notify(user.id, "passwordChanged", {}, "/account/settings");
  redirect("/login?reset=1");
}

// ---------- Account settings ----------

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/account/settings");
  if (!(await rateLimit(`change-pw:${user.id}`, 5, 15 * 60))) return { error: e.tooMany };

  const current = str(fd, "currentPassword");
  if (!(await bcrypt.compare(current, user.passwordHash))) return { fieldErrors: { currentPassword: e.currentPassword } };
  const password = str(fd, "password");
  const pwError = passwordError(password, [user.name, ...user.name.split(" "), emailLocalPart(user.email ?? "")]);
  if (pwError) return { fieldErrors: { password: pwError } };
  if (password === current) return { fieldErrors: { password: e.samePassword } };
  if (password !== str(fd, "confirmPassword")) return { fieldErrors: { confirmPassword: e.passwordMismatch } };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(password, BCRYPT_COST), passwordChangedAt: new Date() },
  });
  await notify(user.id, "passwordChanged", {}, "/account/settings");
  // Every session, this one included, now has to sign in again.
  await signOut({ redirectTo: "/login?changed=1" });
  return {};
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/account/settings");
  const name = str(fd, "name").trim().replace(/\s+/g, " ");
  const phoneRaw = str(fd, "phone").trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  const fieldErrors: Record<string, string> = {};
  if (!PERSON_NAME.test(name)) fieldErrors.name = e.name;
  if (phoneRaw && !phone) fieldErrors.phone = e.phone;
  // An account must keep at least one way to sign in.
  if (!phone && !user.email) fieldErrors.phone = e.phone;
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  try {
    await prisma.user.update({ where: { id: user.id }, data: { name, phone } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { fieldErrors: { phone: e.phoneTaken } };
    throw error;
  }
  return { notice: t.notifications.saved };
}

export async function signOutEverywhereAction(): Promise<FormState> {
  const user = await requireUser("/account/settings");
  await prisma.user.update({ where: { id: user.id }, data: { sessionsRevokedAt: new Date() } });
  await signOut({ redirectTo: "/login" });
  return {};
}

// The last step of deleting an account: the page before it explains what goes and what stays.
export async function deleteAccountAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/account/delete");
  const result = await deleteAccount(user.id, String(fd.get("password") ?? ""), String(fd.get("confirm") ?? ""));
  if (!result.done) return { error: result.error, fieldErrors: result.fieldErrors };
  await signOut({ redirectTo: "/account-deleted" });
  return {};
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
