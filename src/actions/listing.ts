"use server";

import type { PackageTier, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import {
  CANCELLATION_POLICIES,
  LANGUAGES,
  MAX_DESCRIPTION,
  MAX_TAGS,
  MAX_TITLE,
  MIN_DESCRIPTION,
  MIN_TITLE,
  WIZARD_STEPS,
  configFor,
  isActiveCategory,
  parseFields,
} from "@/lib/categories";
import { blockContacts } from "@/lib/contact-guard";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { normalizePhone, slugify } from "@/lib/format";
import {
  asFaqs,
  asListingFiles,
  asRawExtras,
  asRequirements,
  parseJsonField,
  pdfName,
  type Extra,
  type ListingFile,
} from "@/lib/listing-content";
import { requireVendor } from "@/lib/session";
import {
  UploadError,
  deletePrivateDocument,
  deletePublicFile,
  storePrivateDocument,
  storePublicImage,
  validateDocument,
  validateImages,
  validatePdfs,
} from "@/lib/storage";
import { t } from "@/lib/strings";
import { publishListing } from "@/lib/listing-publish";
import { canCreateListing, listingsInUse } from "@/lib/vendor-status";
import { LEVEL_LIMITS, listingAllowance, photoLimit } from "@/lib/vendor-rules";
import { randomBytes } from "node:crypto";

const e = t.wizard.errors;
const TIERS: PackageTier[] = ["BASIC", "STANDARD", "PREMIUM"];
const TITLE_CHARS = /^[\p{L}\p{N} ,.&'()\/-]+$/u;
const TAG_CHARS = /^[\p{L}\p{N} ]+$/u;
const IBAN = /^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/;
const MAX_LIST_ITEMS = 10;
const EXTRA_NAME = /^[\p{L}\p{N} ,.&'()\/-]{3,40}$/u;

async function ownedListing(id: string, vendorId: string) {
  const listing = await prisma.listing.findUnique({ where: { id }, include: { category: true } });
  if (!listing || listing.vendorId !== vendorId || listing.status === "CUSTOM") notFound();
  return listing;
}

// Any saved change goes back through approval.
function afterSave(step: number, currentDraftStep: number) {
  return { status: "DRAFT" as const, draftStep: Math.max(currentDraftStep, Math.min(step + 1, WIZARD_STEPS)) };
}

function done(listing: { id: string; slug: string }, step: number, fd: FormData): never {
  revalidatePath("/", "layout");
  const intent = fd.get("intent");
  if (intent === "preview") redirect(`/listing/${listing.slug}`);
  if (intent === "save") redirect(`/vendor/listings/${listing.id}/edit/${step}?saved=1`);
  redirect(`/vendor/listings/${listing.id}/edit/${step + 1}`);
}

function files(fd: FormData, name: string) {
  return fd.getAll(name).filter((v): v is File => v instanceof File && v.size > 0);
}

function limitError(allowance: { ok: false; reason: "limit" | "standing"; limit: number | null }) {
  return allowance.reason === "standing" ? t.limits.restricted : t.limits.full(allowance.limit ?? 0);
}

export async function saveOverview(listingId: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor();
  if (!listingId) {
    const allowance = await canCreateListing(vendor);
    if (!allowance.ok) return { error: limitError(allowance) };
  }
  const fieldErrors: Record<string, string> = {};

  const title = String(fd.get("title") ?? "").trim().replace(/\s+/g, " ");
  if (title.length < MIN_TITLE || title.length > MAX_TITLE) fieldErrors.title = e.title;
  else if (!TITLE_CHARS.test(title)) fieldErrors.title = e.titleChars;

  const tags = [
    ...new Set(
      String(fd.get("tags") ?? "")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
  if (!tags.length) fieldErrors.tags = e.tagsMin;
  else if (tags.length > MAX_TAGS) fieldErrors.tags = e.tags;
  else if (tags.some((tag) => tag.length > 30 || !TAG_CHARS.test(tag))) fieldErrors.tags = e.tagChars;

  const city = await prisma.location.findUnique({ where: { id: String(fd.get("city") ?? "") } });
  const areaId = String(fd.get("area") ?? "");
  const area = areaId ? await prisma.location.findUnique({ where: { id: areaId } }) : null;
  const validCity = city?.type === "CITY";
  const validArea = !areaId || (area?.type === "AREA" && area.parentId === city?.id);
  if (!validCity || !validArea) fieldErrors.city = e.location;
  const locationId = area?.id ?? city?.id ?? "";

  // The category decides which fields are stored, so it is fixed once chosen.
  const existing = listingId ? await ownedListing(listingId, vendor.id) : null;
  const categoryKey = existing?.category.key ?? String(fd.get("category") ?? "");
  const category = isActiveCategory(categoryKey) ? await prisma.category.findUnique({ where: { key: categoryKey } }) : null;
  if (!category) {
    fieldErrors.category = e.category;
    return { fieldErrors, error: t.common.fixErrors };
  }

  const attributeFields = configFor(category.key).attributeFields;
  const parsed = parseFields(attributeFields, fd, "attr.");
  Object.assign(fieldErrors, parsed.errors);
  await blockContacts(
    vendor.userId,
    "LISTING",
    { title, tags: tags.join(" "), ...typedText(attributeFields, fd, "attr.") },
    fieldErrors,
  );
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: t.common.fixErrors };
  const attributes = parsed.values as Prisma.InputJsonValue;

  if (existing) {
    await prisma.listing.update({
      where: { id: existing.id },
      data: { title, tags, locationId, attributes, ...afterSave(1, existing.draftStep) },
    });
    done(existing, 1, fd);
  }

  const created = await prisma.listing.create({
    data: {
      vendorId: vendor.id,
      categoryId: category.id,
      locationId,
      title,
      tags,
      attributes,
      slug: `${slugify(title) || "listing"}-${randomBytes(3).toString("hex")}`,
      draftStep: 2,
    },
  });
  done(created, 1, fd);
}

export async function savePricing(listingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor();
  const listing = await ownedListing(listingId, vendor.id);
  const config = configFor(listing.category.key);
  const offerPackages = fd.get("offerPackages") === "on";

  const fieldErrors: Record<string, string> = {};
  const rows: { tier: PackageTier; name: string; price: number; details: string; fields: Prisma.InputJsonValue }[] = [];
  const written: Record<string, string> = {};

  for (const tier of offerPackages ? TIERS : (["BASIC"] as PackageTier[])) {
    const name = String(fd.get(`${tier}.name`) ?? "").trim();
    const priceRaw = String(fd.get(`${tier}.price`) ?? "").trim();
    const details = String(fd.get(`${tier}.details`) ?? "").trim();

    const price = /^\d+$/.test(priceRaw) ? Number(priceRaw) : NaN;
    if (name.length < 3 || name.length > 35) fieldErrors[`${tier}.name`] = e.packageName;
    if (!Number.isInteger(price) || price < 100 || price > 10_000_000) fieldErrors[`${tier}.price`] = e.price;
    if (details.length < 10 || details.length > 100) fieldErrors[`${tier}.details`] = e.packageDetails;

    const parsed = parseFields(config.packageFields, fd, `${tier}.f.`);
    Object.assign(fieldErrors, parsed.errors);
    Object.assign(written, { [`${tier}.name`]: name, [`${tier}.details`]: details }, typedText(config.packageFields, fd, `${tier}.f.`));

    const previous = rows[rows.length - 1];
    if (previous && !fieldErrors[`${tier}.price`] && price <= previous.price) fieldErrors[`${tier}.price`] = e.priceOrder;
    rows.push({ tier, name, price, details, fields: parsed.values });
  }

  const presets: string[] = config.extras;
  const extras: Extra[] = [];
  for (const raw of asRawExtras(parseJsonField(fd.get("extras"))).slice(0, 12)) {
    const isCustom = raw.key.startsWith("custom-");
    if (!isCustom && !presets.includes(raw.key)) continue;
    const label = raw.label?.trim();
    if (isCustom && !EXTRA_NAME.test(label ?? "")) fieldErrors[`extra.${raw.key}.label`] = e.extraName;
    const price = /^\d+$/.test(raw.price) ? Number(raw.price) : NaN;
    if (!Number.isInteger(price) || price < 100 || price > 1_000_000) fieldErrors[`extra.${raw.key}.price`] = e.extraPrice;
    extras.push({ key: raw.key, ...(isCustom && { label }), price, charge: raw.charge });
    if (isCustom) written[`extra.${raw.key}.label`] = label ?? "";
  }
  await blockContacts(vendor.userId, "LISTING", written, fieldErrors);
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: t.common.fixErrors };

  const removed = TIERS.filter((tier) => !rows.some((r) => r.tier === tier));

  await prisma.$transaction([
    ...rows.map((r) =>
      prisma.package.upsert({
        where: { listingId_tier: { listingId, tier: r.tier } },
        create: { listingId, ...r },
        update: { ...r, active: true },
      }),
    ),
    // A removed tier stays in the table if bookings still reference it.
    prisma.package.deleteMany({ where: { listingId, tier: { in: removed }, bookings: { none: {} } } }),
    prisma.package.updateMany({ where: { listingId, tier: { in: removed } }, data: { active: false } }),
    prisma.listing.update({
      where: { id: listingId },
      data: { startingPrice: Math.min(...rows.map((r) => r.price)), extras, ...afterSave(2, listing.draftStep) },
    }),
  ]);
  done(listing, 2, fd);
}

export async function saveDescription(listingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor();
  const listing = await ownedListing(listingId, vendor.id);

  const fieldErrors: Record<string, string> = {};
  const description = String(fd.get("description") ?? "").trim();
  if (description.length < MIN_DESCRIPTION || description.length > MAX_DESCRIPTION) fieldErrors.description = e.description;

  const languages = fd.getAll("languages").map(String).filter((l) => (LANGUAGES as string[]).includes(l));
  if (!languages.length) fieldErrors.languages = e.languages;

  const cancellationPolicy = String(fd.get("cancellationPolicy") ?? "");
  if (!(CANCELLATION_POLICIES as string[]).includes(cancellationPolicy)) fieldErrors.cancellationPolicy = e.cancellation;

  const faqs = asFaqs(parseJsonField(fd.get("faqs"))).map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }));
  if (faqs.length > MAX_LIST_ITEMS) return { error: e.tooMany };
  faqs.forEach((faq, i) => {
    if (faq.question.length < 5 || faq.question.length > 150) fieldErrors[`faq.${i}.question`] = e.faqQuestion;
    if (faq.answer.length < 5 || faq.answer.length > 600) fieldErrors[`faq.${i}.answer`] = e.faqAnswer;
  });
  await blockContacts(
    vendor.userId,
    "LISTING",
    {
      description,
      ...Object.fromEntries(faqs.flatMap((f, i) => [[`faq.${i}.question`, f.question], [`faq.${i}.answer`, f.answer]])),
    },
    fieldErrors,
  );
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: t.common.fixErrors };

  await prisma.listing.update({
    where: { id: listingId },
    data: { description, languages, cancellationPolicy, faqs, ...afterSave(3, listing.draftStep) },
  });
  done(listing, 3, fd);
}

export async function saveRequirements(listingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor();
  const listing = await ownedListing(listingId, vendor.id);

  const items = asRequirements(parseJsonField(fd.get("requirements"))).map((r) => ({
    text: r.text.trim(),
    type: r.type,
    required: r.required,
    options: r.type === "CHOICE" ? [...new Set(r.options.map((o) => o.trim().slice(0, 80)).filter(Boolean))] : [],
  }));
  if (items.length > MAX_LIST_ITEMS) return { error: e.tooMany };

  const fieldErrors: Record<string, string> = {};
  items.forEach((item, i) => {
    if (item.text.length < 5 || item.text.length > 200) fieldErrors[`req.${i}.text`] = e.reqText;
    if (item.type === "CHOICE" && (item.options.length < 2 || item.options.length > 10)) fieldErrors[`req.${i}.options`] = e.reqOptions;
  });
  await blockContacts(
    vendor.userId,
    "LISTING",
    Object.fromEntries(items.flatMap((item, i) => [[`req.${i}.text`, item.text], [`req.${i}.options`, item.options.join(" | ")]])),
    fieldErrors,
  );
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: t.common.fixErrors };

  await prisma.listing.update({
    where: { id: listingId },
    data: { requirements: items, ...afterSave(4, listing.draftStep) },
  });
  done(listing, 4, fd);
}

export async function saveGallery(listingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor();
  const listing = await ownedListing(listingId, vendor.id);
  const maxPhotos = photoLimit(vendor.level, configFor(listing.category.key).maxPhotos);
  const maxPdfs = LEVEL_LIMITS[vendor.level].pdfs;

  const fieldErrors: Record<string, string> = {};
  // Only photos already on this listing can be kept, never an arbitrary URL.
  const requestedKeep = new Set(fd.getAll("keepPhotos").map(String));
  const keep = listing.photos.filter((p) => requestedKeep.has(p));
  const newFiles = files(fd, "photos");
  const totalPhotos = keep.length + newFiles.length;
  if (totalPhotos < 1) fieldErrors.photos = e.photosMin;
  // After a level drop, photos already on the listing may stay, but no more are added.
  if (totalPhotos > maxPhotos && (newFiles.length || totalPhotos > listing.photos.length)) {
    fieldErrors.photos = e.photosMax(maxPhotos);
  }

  const currentPdfs = asListingFiles(listing.files);
  const requestedKeepPdfs = new Set(fd.getAll("keepFiles").map(String));
  const keepPdfs = currentPdfs.filter((f) => requestedKeepPdfs.has(f.url));
  const newPdfs = files(fd, "pdfs");
  if (newPdfs.length && keepPdfs.length + newPdfs.length > maxPdfs) fieldErrors.pdfs = e.pdfsMax(maxPdfs);

  let inspectedPdfs: Awaited<ReturnType<typeof validatePdfs>> = [];
  if (!fieldErrors.pdfs && newPdfs.length) {
    try {
      inspectedPdfs = await validatePdfs(newPdfs);
    } catch (error) {
      if (!(error instanceof UploadError)) throw error;
      fieldErrors.pdfs = error.message;
    }
  }

  let inspected: Awaited<ReturnType<typeof validateImages>> = [];
  if (!fieldErrors.photos) {
    try {
      inspected = await validateImages(newFiles);
    } catch (error) {
      if (!(error instanceof UploadError)) throw error;
      fieldErrors.photos = error.message;
    }
  }
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: t.common.fixErrors };

  const added = await Promise.all(inspected.map((item) => storePublicImage(item, "listings")));
  const addedPdfs: ListingFile[] = await Promise.all(
    inspectedPdfs.map(async (item, i) => ({
      url: await storePublicImage(item, "listing-files"),
      name: pdfName(newPdfs[i].name),
      size: item.buffer.length,
    })),
  );
  await prisma.listing.update({
    where: { id: listingId },
    data: { photos: [...keep, ...added], files: [...keepPdfs, ...addedPdfs], ...afterSave(5, listing.draftStep) },
  });
  await Promise.all(listing.photos.filter((p) => !keep.includes(p)).map(deletePublicFile));
  await Promise.all(currentPdfs.filter((f) => !keepPdfs.includes(f)).map((f) => deletePublicFile(f.url)));
  done(listing, 5, fd);
}

export async function submitForApproval(listingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor();
  const listing = await ownedListing(listingId, vendor.id);
  const config = configFor(listing.category.key);
  const steps = t.wizard.steps;

  // A listing that was live before is not new, so a level drop never blocks its return.
  const allowance = listingAllowance(
    vendor.level,
    vendor.cancelStanding,
    await listingsInUse(vendor.id, listingId),
    listing.publishedAt !== null,
  );
  if (!allowance.ok) {
    return { error: allowance.reason === "standing" ? t.limits.restricted : t.limits.submitBlocked(allowance.limit ?? 0) };
  }

  const basic = await prisma.package.findFirst({ where: { listingId, tier: "BASIC", active: true } });
  if (!basic) return { error: e.incomplete(steps[1]) };
  if (!listing.description) return { error: e.incomplete(steps[2]) };
  if (!listing.photos.length) return { error: e.incomplete(steps[4]) };

  const fieldErrors: Record<string, string> = {};
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  if (!phone) fieldErrors.phone = e.phone;

  const payoutMethod = String(fd.get("payoutMethod") ?? "");
  const rawAccount = String(fd.get("payoutAccount") ?? "").replace(/\s/g, "").toUpperCase();
  let payoutAccount: string | null = null;
  if (payoutMethod === "BANK") {
    payoutAccount = IBAN.test(rawAccount) ? rawAccount : null;
    if (!payoutAccount) fieldErrors.payoutAccount = e.payoutIban;
  } else if (payoutMethod === "JAZZCASH" || payoutMethod === "EASYPAISA") {
    payoutAccount = /^03\d{9}$/.test(rawAccount) ? normalizePhone(rawAccount) : null;
    if (!payoutAccount) fieldErrors.payoutAccount = e.payoutWallet;
  } else {
    fieldErrors.payoutMethod = e.payoutMethod;
  }

  const existing = await prisma.vendorDocument.findMany({
    where: { vendorId: vendor.id, OR: [{ listingId: null }, { listingId }] },
  });

  const uploads: { type: (typeof config.requiredDocs)[number]; item: Awaited<ReturnType<typeof validateDocument>> }[] = [];
  for (const type of [...config.requiredDocs, ...config.optionalDocs]) {
    const [file] = files(fd, `doc.${type}`);
    if (!file) {
      const required = config.requiredDocs.includes(type);
      if (required && !existing.some((d) => d.type === type)) fieldErrors[`doc.${type}`] = e.docRequired;
      continue;
    }
    try {
      uploads.push({ type, item: await validateDocument(file) });
    } catch (error) {
      if (!(error instanceof UploadError)) throw error;
      fieldErrors[`doc.${type}`] = error.message;
    }
  }
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: t.common.fixErrors };

  for (const { type, item } of uploads) {
    const stored = await storePrivateDocument(item);
    const replaced = existing.filter((d) => d.type === type);
    await prisma.vendorDocument.deleteMany({ where: { id: { in: replaced.map((d) => d.id) } } });
    await Promise.all(replaced.map((d) => deletePrivateDocument(d.storageKey)));
    await prisma.vendorDocument.create({
      data: { vendorId: vendor.id, type, ...stored, listingId: type === "VEHICLE_PAPERS" ? listingId : null },
    });
  }

  await prisma.$transaction([
    prisma.vendor.update({
      where: { id: vendor.id },
      data: {
        phone,
        payoutMethod: payoutMethod as "JAZZCASH" | "EASYPAISA" | "BANK",
        payoutAccount,
      },
    }),
    prisma.listing.update({ where: { id: listingId }, data: { status: "PENDING", rejectionReason: null } }),
  ]);

  // No staff check: an approved vendor's listing goes live now; otherwise it waits for
  // the vendor's account approval.
  const live = await publishListing(listingId);
  revalidatePath("/", "layout");
  redirect(live ? "/vendor/listings?tab=live&submitted=1" : "/vendor/listings?tab=pending&submitted=1");
}

// The free text a vendor typed into a category's fields, keyed like the form, for the
// contact check. Numbers, choices and times cannot carry contact details.
function typedText(defs: { name: string; type: string }[], fd: FormData, prefix: string): Record<string, string> {
  return Object.fromEntries(
    defs
      .filter((def) => !["checkbox", "multi", "number", "select", "time"].includes(def.type))
      .map((def) => [prefix + def.name, String(fd.get(prefix + def.name) ?? "").trim()]),
  );
}
