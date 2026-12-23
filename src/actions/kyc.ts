"use server";

import type { IdType, KycDocType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ageOn, kycDocs, MIN_AGE, normalizeIdNumber, normalizeRegistration } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { isStaff } from "@/lib/permissions";
import type { FormState } from "@/lib/form";
import { parseDateInput, todayInPakistan } from "@/lib/format";
import { refreshVendor } from "@/lib/metrics";
import { notify, notifyAdmins } from "@/lib/notifications";
import { requirePermission, requireUser } from "@/lib/session";
import { deletePrivateDocument, storePrivateDocument, UploadError, validateDocument, validateImages } from "@/lib/storage";
import { t } from "@/lib/strings";

const e = t.kyc.errors;
const PERSON_NAME = /^[\p{L} .'-]{2,80}$/u;
const PLAIN_TEXT = /^[\p{L}\p{N} .,&'()\/#:-]{2,200}$/u;

const text = (fd: FormData, name: string, max = 200) => String(fd.get(name) ?? "").trim().replace(/\s+/g, " ").slice(0, max);

export async function submitKyc(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/verification");
  if (isStaff(user.role)) return { error: e.admin };
  if (!user.emailVerifiedAt) return { error: t.auth.verifyNeeded };
  const existing = await prisma.kyc.findUnique({ where: { userId: user.id }, include: { documents: true } });
  const company = user.vendor?.kind === "COMPANY";
  // A verified person who later opens a company account still has to add the business.
  const addingBusiness = company && existing?.status === "APPROVED" && !existing.registrationNumber;
  if (existing?.status === "APPROVED" && !addingBusiness) return { error: e.approved };
  const fieldErrors: Record<string, string> = {};

  const legalName = text(fd, "legalName", 80);
  if (!PERSON_NAME.test(legalName)) fieldErrors.legalName = e.legalName;

  const idTypeRaw = String(fd.get("idType") ?? "");
  const idType: IdType | null = idTypeRaw === "CNIC" || idTypeRaw === "PASSPORT" ? idTypeRaw : null;
  if (!idType) fieldErrors.idType = e.idType;

  const idNumber = idType ? normalizeIdNumber(idType, String(fd.get("idNumber") ?? "")) : null;
  if (idType && !idNumber) fieldErrors.idNumber = idType === "CNIC" ? e.cnic : e.passport;

  // A CNIC holder is Pakistani; passport holders say where they are from.
  const nationality = idType === "PASSPORT" ? text(fd, "nationality", 60) : "Pakistan";
  if (idType === "PASSPORT" && !PERSON_NAME.test(nationality)) fieldErrors.nationality = e.nationality;

  const dob = parseDateInput(fd.get("dateOfBirth"));
  const today = todayInPakistan();
  if (!dob || dob < "1900-01-01" || dob > today) fieldErrors.dateOfBirth = e.dateOfBirth;
  else if (ageOn(dob, today) < MIN_AGE) fieldErrors.dateOfBirth = e.tooYoung(MIN_AGE);

  let business: { businessLegalName: string; registrationNumber: string; tourismLicenseNumber: string | null; businessAddress: string } | null = null;
  if (company) {
    const businessLegalName = text(fd, "businessLegalName", 100);
    const registrationNumber = normalizeRegistration(String(fd.get("registrationNumber") ?? ""));
    const licenseRaw = text(fd, "tourismLicenseNumber", 30);
    const tourismLicenseNumber = licenseRaw ? normalizeRegistration(licenseRaw) : null;
    const businessAddress = text(fd, "businessAddress", 200);
    if (!PLAIN_TEXT.test(businessLegalName)) fieldErrors.businessLegalName = e.businessLegalName;
    if (!registrationNumber) fieldErrors.registrationNumber = e.registration;
    if (licenseRaw && !tourismLicenseNumber) fieldErrors.tourismLicenseNumber = e.license;
    if (!PLAIN_TEXT.test(businessAddress) || businessAddress.length < 8) fieldErrors.businessAddress = e.address;
    if (registrationNumber) business = { businessLegalName, registrationNumber, tourismLicenseNumber, businessAddress };
  }

  // Files already on file count, unless the ID type changed and the old photos no
  // longer match what is asked for.
  const keepOld = existing && existing.idType === idType ? existing.documents : [];
  const uploads: { type: KycDocType; item: Awaited<ReturnType<typeof validateDocument>> }[] = [];
  for (const { type, required } of idType ? kycDocs(idType, user.vendor?.kind ?? null) : []) {
    const file = fd.get(`doc.${type}`);
    if (!(file instanceof File) || file.size === 0) {
      if (required && !keepOld.some((d) => d.type === type)) fieldErrors[`doc.${type}`] = e.docRequired;
      continue;
    }
    try {
      // The selfie must be a photo, so the reviewer can compare faces.
      uploads.push({ type, item: type === "SELFIE" ? (await validateImages([file]))[0] : await validateDocument(file) });
    } catch (error) {
      if (!(error instanceof UploadError)) throw error;
      fieldErrors[`doc.${type}`] = type === "SELFIE" ? e.selfieImage : error.message;
    }
  }

  if (Object.keys(fieldErrors).length || !idType || !idNumber || !dob || (company && !business)) {
    return { fieldErrors, error: t.common.fixErrors };
  }

  const data = {
    status: "PENDING" as const,
    note: null,
    legalName,
    idType,
    idNumber,
    nationality,
    dateOfBirth: new Date(`${dob}T00:00:00Z`),
    businessLegalName: business?.businessLegalName ?? null,
    registrationNumber: business?.registrationNumber ?? null,
    tourismLicenseNumber: business?.tourismLicenseNumber ?? null,
    businessAddress: business?.businessAddress ?? null,
    submittedAt: new Date(),
    reviewedAt: null,
  };

  const stored = await Promise.all(uploads.map(async ({ type, item }) => ({ type, ...(await storePrivateDocument(item)) })));
  const replacedTypes = new Set(stored.map((s) => s.type));
  // Old files are dropped when replaced, or when the ID type changed.
  const dropped = (existing?.documents ?? []).filter((d) => replacedTypes.has(d.type) || !keepOld.includes(d));

  // The update only applies while the check is not approved, so a submission racing
  // an admin's approval cannot reopen it.
  const saved = await prisma.$transaction(async (tx) => {
    let kycId: string;
    if (existing) {
      const { count } = await tx.kyc.updateMany({
        where: { id: existing.id, ...(addingBusiness ? { registrationNumber: null } : { status: { not: "APPROVED" } }) },
        data,
      });
      if (!count) return null;
      kycId = existing.id;
    } else {
      kycId = (await tx.kyc.create({ data: { userId: user.id, ...data } })).id;
    }
    await tx.kycDocument.deleteMany({ where: { id: { in: dropped.map((d) => d.id) } } });
    await tx.kycDocument.createMany({ data: stored.map((s) => ({ kycId, ...s })) });
    if (user.vendor && user.vendor.verificationStatus !== "APPROVED") {
      await tx.vendor.update({ where: { id: user.vendor.id }, data: { verificationStatus: "PENDING", verificationNote: null } });
    }
    return kycId;
  });
  if (!saved) {
    await Promise.all(stored.map((s) => deletePrivateDocument(s.storageKey)));
    return { error: e.approved };
  }
  await Promise.all(dropped.map((d) => deletePrivateDocument(d.storageKey)));

  await notifyAdmins("kycSubmitted", { name: user.name }, "/admin/kyc", "kyc.review");
  revalidatePath("/", "layout");
  redirect("/verification");
}

function reasonFrom(fd: FormData) {
  return String(fd.get("reason") ?? "").trim().slice(0, 500);
}

export async function approveKyc(kycId: string): Promise<FormState> {
  await requirePermission("kyc.review", "/admin/kyc");
  const { count } = await prisma.kyc.updateMany({
    where: { id: kycId, status: { in: ["PENDING", "REJECTED"] } },
    data: { status: "APPROVED", note: null, reviewedAt: new Date() },
  });
  if (!count) return { error: t.admin.stale };

  const kyc = await prisma.kyc.findUnique({ where: { id: kycId }, select: { userId: true, user: { select: { vendor: true } } } });
  const vendor = kyc?.user.vendor;
  // For a vendor, the identity check is the vendor approval.
  if (vendor && vendor.verificationStatus !== "APPROVED") {
    await prisma.vendor.update({ where: { id: vendor.id }, data: { verificationStatus: "APPROVED", verificationNote: null } });
    await refreshVendor(vendor.id); // sets level from NEW to VERIFIED
  }
  if (kyc) await notify(kyc.userId, vendor ? "vendorApproved" : "kycApproved", {}, vendor ? "/vendor" : "/verification");
  revalidatePath("/", "layout");
  return {};
}

export async function rejectKyc(kycId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requirePermission("kyc.review", "/admin/kyc");
  const reason = reasonFrom(fd);
  if (!reason) return { fieldErrors: { reason: t.admin.reasonRequired } };

  const { count } = await prisma.kyc.updateMany({
    where: { id: kycId, status: { in: ["PENDING", "APPROVED"] } },
    data: { status: "REJECTED", note: reason, reviewedAt: new Date() },
  });
  if (!count) return { error: t.admin.stale };

  const kyc = await prisma.kyc.findUnique({ where: { id: kycId }, select: { userId: true, user: { select: { vendor: true } } } });
  const vendor = kyc?.user.vendor;
  if (vendor) {
    // Same effect as rejecting the vendor: listings leave the site until fixed.
    await prisma.vendor.update({ where: { id: vendor.id }, data: { verificationStatus: "REJECTED", verificationNote: reason, level: "NEW" } });
    await prisma.listing.updateMany({
      where: { vendorId: vendor.id, status: { in: ["PENDING", "LIVE"] } },
      data: { status: "DRAFT", rejectionReason: reason },
    });
  }
  if (kyc) await notify(kyc.userId, "kycRejected", { reason }, "/verification");
  revalidatePath("/", "layout");
  return {};
}
