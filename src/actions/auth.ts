"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut, unstable_update } from "@/auth";
import { prisma } from "@/lib/db";
import { refreshVendor } from "@/lib/metrics";
import type { FormState } from "@/lib/form";
import { parseAccountType } from "@/lib/accounts";
import { normalizeIdentifier, safeCallback } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { t } from "@/lib/strings";

const e = t.auth.errors;
const PERSON_NAME = /^[\p{L} .'-]{2,80}$/u;
const BUSINESS_NAME = /^[\p{L}\p{N} .,&'()-]{2,60}$/u;

async function establishSession(identifier: string, password: string, redirectTo: string) {
  try {
    await signIn("credentials", { identifier, password, redirectTo });
  } catch (error) {
    if (error instanceof AuthError) return { error: e.invalidLogin };
    throw error; // signIn signals success by throwing a redirect
  }
  return {};
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  return establishSession(
    String(fd.get("identifier") ?? ""),
    String(fd.get("password") ?? ""),
    safeCallback(fd.get("callbackUrl")),
  );
}

// Reads the business name and account type for a vendor account.
function readVendor(fd: FormData) {
  const displayName = String(fd.get("displayName") ?? "").trim();
  const type = parseAccountType(fd.get("accountType"));
  const fieldErrors: Record<string, string> = {};
  if (!BUSINESS_NAME.test(displayName)) fieldErrors.displayName = e.businessName;
  if (!type) fieldErrors.accountType = e.accountType;
  return { fieldErrors, vendor: type ? { displayName: displayName.slice(0, 60), ...type } : null };
}

type VendorInput = NonNullable<ReturnType<typeof readVendor>["vendor"]>;

async function createAccount(fd: FormData, vendorForm: ReturnType<typeof readVendor> | null, redirectTo: string): Promise<FormState> {
  const name = String(fd.get("name") ?? "").trim();
  const identifier = String(fd.get("identifier") ?? "");
  const password = String(fd.get("password") ?? "");

  const fieldErrors: Record<string, string> = {};
  const where = normalizeIdentifier(identifier);
  if (!PERSON_NAME.test(name)) fieldErrors.name = e.name;
  if (!where) fieldErrors.identifier = e.identifier;
  if (password.length < 8 || password.length > 72) fieldErrors.password = e.password;
  Object.assign(fieldErrors, vendorForm?.fieldErrors);
  const vendor: VendorInput | null = vendorForm?.vendor ?? null;
  if (Object.keys(fieldErrors).length || !where || (vendorForm && !vendor)) return { fieldErrors };

  try {
    await prisma.user.create({
      data: {
        name: name.slice(0, 80),
        ...where,
        passwordHash: await bcrypt.hash(password, 10),
        role: vendor ? "VENDOR" : "TOURIST",
        ...(vendor && { vendor: { create: { ...vendor, phone: "phone" in where ? where.phone : null } } }),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { fieldErrors: { identifier: e.taken } };
    }
    throw error;
  }
  return establishSession(identifier, password, redirectTo);
}

export async function signUpAction(_: FormState, fd: FormData): Promise<FormState> {
  return createAccount(fd, null, safeCallback(fd.get("callbackUrl")));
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

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
