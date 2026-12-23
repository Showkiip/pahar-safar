import Link from "next/link";
import type { DocumentType, Package, PackageTier, VendorLevel } from "@prisma/client";
import type { ReactNode } from "react";
import { saveDescription, saveGallery, saveOverview, savePricing, saveRequirements, submitForApproval } from "@/actions/listing";
import {
  CANCELLATION_POLICIES,
  CATEGORY_CONFIG,
  LANGUAGES,
  MAX_DESCRIPTION,
  MAX_TITLE,
  WIZARD_STEPS,
  type ActiveCategoryKey,
  type FieldValues,
} from "@/lib/categories";
import { asExtras, asFaqs, asListingFiles, asRequirements } from "@/lib/listing-content";
import { LEVEL_LIMITS, photoLimit } from "@/lib/vendor-rules";
import { t } from "@/lib/strings";
import { ActionForm, CheckGroup, RowLayout, SelectInput, SubmitButton, TextArea, TextInput } from "./form";
import { DescriptionEditor } from "./description-editor";
import { ExtrasEditor } from "./extras-editor";
import { FaqEditor } from "./faq-editor";
import { LocationPicker, type LocationNode } from "./location-picker";
import { OverviewFields } from "./overview-fields";
import { PayoutFields } from "./payout-fields";
import { PdfPicker } from "./pdf-picker";
import { FileInput, PhotoGallery } from "./photo-picker";
import { PricingTable, type TierValues } from "./pricing-table";
import { RequirementsEditor } from "./requirements-editor";
import { TagInput } from "./tag-input";
import { btnSecondary } from "./ui";

const w = t.wizard;
const FORM_ID = "wizard-form";
const IMAGE_TYPES = "image/jpeg,image/png,image/webp";
const DOC_TYPES = `${IMAGE_TYPES},application/pdf`;
const cardClass = "rounded border border-gray-300 bg-white p-6 md:p-10";
const headingClass = "border-b border-gray-300 pb-6 text-3xl font-normal text-gray-600";

function WizardTabs({ step, listingId, reached }: { step: number; listingId: string | null; reached: number }) {
  return (
    <div className="border-b border-gray-300 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4">
        <nav className="flex min-w-0 gap-1 overflow-x-auto">
          {w.steps.map((name, i) => {
            const n = i + 1;
            const current = n === step;
            const style = `block whitespace-nowrap border-b-[3px] px-3 py-4 text-sm ${
              current ? "border-accent font-semibold text-ink" : "border-transparent text-muted"
            }`;
            return listingId && n <= reached ? (
              <Link key={name} href={`/vendor/listings/${listingId}/edit/${n}`} aria-current={current ? "step" : undefined} className={`${style} hover:text-ink`}>
                {name}
              </Link>
            ) : (
              <span key={name} aria-current={current ? "step" : undefined} className={style}>{name}</span>
            );
          })}
        </nav>
        {step < WIZARD_STEPS && (
          <div className="hidden flex-none gap-2 lg:flex">
            <button type="submit" form={FORM_ID} name="intent" value="save" className={btnSecondary}>{w.save}</button>
            <button type="submit" form={FORM_ID} name="intent" value="preview" className={btnSecondary}>{w.savePreview}</button>
          </div>
        )}
      </div>
    </div>
  );
}

function TipCard({ step }: { step: number }) {
  const tip = w.tips[step - 1];
  return (
    <aside className="relative hidden h-fit border border-accent/30 bg-accent-soft p-6 pt-9 lg:block">
      <span className="absolute -top-5 left-1/2 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full bg-accent">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z" />
        </svg>
      </span>
      <h2 className="text-lg font-semibold">{tip.title}</h2>
      <ul className="mt-4 list-disc space-y-2 pl-4 text-sm">
        {tip.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </aside>
  );
}

export function WizardShell({
  step,
  listingId,
  reached,
  notices,
  children,
}: {
  step: number;
  listingId: string | null;
  reached: number;
  notices?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="-mb-16 bg-gray-100 pb-12">
      <WizardTabs step={step} listingId={listingId} reached={reached} />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:py-12">
        <div className="space-y-4">
          {notices}
          {children}
        </div>
        <TipCard step={step} />
      </div>
    </div>
  );
}

function Actions({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Link href="/vendor/listings" className={`${btnSecondary} bg-transparent px-6 py-3`}>{w.cancel}</Link>
      <SubmitButton variant="dark">{label}</SubmitButton>
    </div>
  );
}

export function OverviewStep({
  listing,
  nodes,
}: {
  listing: {
    id: string;
    title: string;
    tags: string[];
    locationId: string;
    attributes: unknown;
    category: { key: string };
  } | null;
  nodes: LocationNode[];
}) {
  return (
    <ActionForm id={FORM_ID} action={saveOverview.bind(null, listing?.id ?? null)} className="space-y-6">
      <h1 className="sr-only">{w.steps[0]}</h1>
      <div className={cardClass}>
        <RowLayout>
          <TextArea
            name="title"
            label={w.title}
            hint={w.titleHint}
            mark="required"
            rows={2}
            maxLength={MAX_TITLE}
            counter="count"
            softHint={{ after: 60, text: w.titleSoftHint }}
            defaultValue={listing?.title}
          />
          <OverviewFields
            initialCategory={listing?.category.key ?? ""}
            locked={Boolean(listing)}
            attributes={(listing?.attributes ?? {}) as FieldValues}
            location={<LocationPicker nodes={nodes} selectedId={listing?.locationId ?? null} />}
          />
          <TagInput name="tags" initial={listing?.tags ?? []} />
        </RowLayout>
      </div>
      <Actions label={w.saveContinue} />
    </ActionForm>
  );
}

export function PricingStep({
  listingId,
  categoryKey,
  packages,
  extras,
}: {
  listingId: string;
  categoryKey: ActiveCategoryKey;
  packages: Package[];
  extras: unknown;
}) {
  const config = CATEGORY_CONFIG[categoryKey];
  const order: PackageTier[] = ["BASIC", "STANDARD", "PREMIUM"];
  const active = packages.filter((p) => p.active);
  const tiers: TierValues[] = order.map((tier) => {
    const pkg = active.find((p) => p.tier === tier);
    return { tier, name: pkg?.name, price: pkg?.price, details: pkg?.details, fields: (pkg?.fields ?? {}) as FieldValues };
  });
  return (
    <ActionForm id={FORM_ID} action={savePricing.bind(null, listingId)} className="space-y-6">
      <PricingTable
        tiers={tiers}
        defs={config.packageFields}
        initialOffer={active.length !== 1}
        unitLabel={t.units[config.unit].per}
        nameIdeas={w.nameIdeas[categoryKey]}
      />
      <ExtrasEditor presets={config.extras} initial={asExtras(extras)} unitLabel={t.units[config.unit].per} />
      <Actions label={w.saveContinue} />
    </ActionForm>
  );
}

export function DescriptionStep({
  listing,
}: {
  listing: { id: string; description: string | null; languages: string[]; cancellationPolicy: string | null; faqs: unknown };
}) {
  return (
    <ActionForm id={FORM_ID} action={saveDescription.bind(null, listing.id)} className="space-y-12">
      <div>
        <h1 className={headingClass}>{w.descriptionTitle}</h1>
        <div className="mt-6 [&_label]:mb-3 [&_label]:text-base [&_label]:font-normal [&_label]:text-gray-600">
          <DescriptionEditor name="description" label={w.descriptionIntro} maxLength={MAX_DESCRIPTION} defaultValue={listing.description ?? ""} />
        </div>
      </div>
      <div>
        <h2 className={headingClass}>{w.policiesTitle}</h2>
        <div className="mt-6">
          <RowLayout>
            <CheckGroup
              name="languages"
              label={w.languages}
              hint={w.languagesHint}
              mark="required"
              options={LANGUAGES.map((l) => ({ value: l, label: t.options[l] }))}
              selected={listing.languages}
            />
            <SelectInput
              name="cancellationPolicy"
              label={w.cancellationPolicy}
              hint={w.cancellationHint}
              mark="required"
              placeholder={w.select}
              defaultValue={listing.cancellationPolicy ?? ""}
              options={CANCELLATION_POLICIES.map((p) => ({ value: p, label: t.options[p] }))}
            />
          </RowLayout>
        </div>
      </div>
      <FaqEditor initial={asFaqs(listing.faqs)} />
      <Actions label={w.saveContinue} />
    </ActionForm>
  );
}

export function RequirementsStep({ listing }: { listing: { id: string; requirements: unknown } }) {
  return (
    <ActionForm id={FORM_ID} action={saveRequirements.bind(null, listing.id)} className="space-y-6">
      <div className={cardClass}>
        <RequirementsEditor initial={asRequirements(listing.requirements)} />
      </div>
      <Actions label={w.saveContinue} />
    </ActionForm>
  );
}

export function GalleryStep({
  listing,
  categoryKey,
  level,
}: {
  listing: { id: string; photos: string[]; files: unknown };
  categoryKey: ActiveCategoryKey;
  level: VendorLevel;
}) {
  const categoryMax = CATEGORY_CONFIG[categoryKey].maxPhotos;
  // A listing may hold more photos than the level allows after a level drop; they stay.
  const max = Math.max(photoLimit(level, categoryMax), listing.photos.length);
  const maxPdfs = LEVEL_LIMITS[level].pdfs;
  return (
    <ActionForm id={FORM_ID} action={saveGallery.bind(null, listing.id)} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-700">{w.galleryTitle}</h1>
        <p className="mt-2 text-sm">{w.galleryIntro}</p>
      </div>
      <p className="rounded border border-gray-200 bg-gray-200/50 p-4 text-sm text-muted">{w.galleryNotice}</p>
      <div className="border-t border-gray-300 pt-6">
        <h2 className="text-lg font-semibold text-gray-700">{w.imagesTitle(max)}<span className="text-danger"> *</span></h2>
        <p className="mb-6 mt-1 text-sm text-muted">{w.imagesIntro}</p>
        <PhotoGallery name="photos" existing={listing.photos} accept={IMAGE_TYPES} max={max} />
      </div>
      <div className="border-t border-gray-300 pt-6">
        <h2 className="text-lg font-semibold text-gray-700">{w.pdfsTitle(maxPdfs)}</h2>
        <p className="mb-4 mt-1 text-sm text-muted">{w.pdfsIntro}</p>
        <PdfPicker name="pdfs" existing={asListingFiles(listing.files)} max={maxPdfs} />
      </div>
      {level !== "TOP_RATED" && (
        <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
          {w.levelLimit(t.levels[level])}{" "}
          <Link href="/vendor" className="font-semibold text-accent hover:underline">{t.limits.title}</Link>
        </p>
      )}
      <Actions label={w.saveContinue} />
    </ActionForm>
  );
}

export function VerificationStep({
  listingId,
  categoryKey,
  docsOnFile,
  phone,
  payoutMethod,
  payoutAccount,
  vendorApproved,
}: {
  listingId: string;
  categoryKey: ActiveCategoryKey;
  docsOnFile: DocumentType[];
  phone: string;
  payoutMethod: string;
  payoutAccount: string;
  vendorApproved: boolean;
}) {
  const config = CATEGORY_CONFIG[categoryKey];
  const docs = [
    ...config.requiredDocs.map((type) => ({ type, optional: false })),
    ...config.optionalDocs.map((type) => ({ type, optional: true })),
  ];
  return (
    <ActionForm id={FORM_ID} action={submitForApproval.bind(null, listingId)} className="space-y-6">
      <div className={cardClass}>
        <h1 className="text-xl font-semibold">{w.verifyTitle}</h1>
        <p className="mb-8 mt-1 text-sm text-muted">{w.docPrivacy}</p>
        {!vendorApproved && (
          <p className="-mt-4 mb-8 rounded bg-amber-50 p-3 text-sm text-amber-900">
            {w.kycFirst}{" "}
            <Link href="/verification" className="font-semibold underline">{t.kyc.start}</Link>
          </p>
        )}
        <RowLayout>
          {docs.map(({ type, optional }) => (
            <FileInput
              key={type}
              name={`doc.${type}`}
              accept={DOC_TYPES}
              label={w.docTypes[type]}
              mark={optional ? "optional" : "required"}
              hint={docsOnFile.includes(type) ? w.onFile : undefined}
            />
          ))}
        </RowLayout>
      </div>
      <div className={cardClass}>
        <h2 className="mb-8 text-xl font-semibold">{w.payoutTitle}</h2>
        <RowLayout>
          <TextInput name="phone" type="tel" inputMode="tel" maxLength={16} label={w.phone} hint={w.phoneHint} mark="required" placeholder="03001234567" defaultValue={phone.replace(/^\+92/, "0")} />
          <PayoutFields method={payoutMethod} account={payoutAccount} />
        </RowLayout>
      </div>
      <Actions label={w.publish} />
    </ActionForm>
  );
}
