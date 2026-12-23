import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  DescriptionStep,
  GalleryStep,
  OverviewStep,
  PricingStep,
  RequirementsStep,
  VerificationStep,
  WizardShell,
} from "@/components/wizard";
import { WIZARD_STEPS, isActiveCategory } from "@/lib/categories";
import { prisma } from "@/lib/db";
import { getLocationTree } from "@/lib/queries";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.vendor.edit, robots: { index: false } };

type Props = { params: Promise<{ id: string; step: string }>; searchParams: Promise<{ saved?: string }> };

export default async function EditListingPage({ params, searchParams }: Props) {
  const { id, step: stepParam } = await params;
  const { saved } = await searchParams;
  const vendor = await requireVendor(`/vendor/listings/${id}/edit/${stepParam}`);
  const step = Number(stepParam);
  if (!Number.isInteger(step) || step < 1 || step > WIZARD_STEPS) notFound();

  const listing = await prisma.listing.findUnique({
    where: { id },
    include: { category: true, packages: true },
  });
  if (!listing || listing.vendorId !== vendor.id || !isActiveCategory(listing.category.key)) notFound();
  if (step > listing.draftStep) redirect(`/vendor/listings/${id}/edit/${listing.draftStep}`);

  const categoryKey = listing.category.key;

  async function body() {
    switch (step) {
      case 1:
        return <OverviewStep listing={listing!} nodes={await getLocationTree()} />;
      case 2:
        return <PricingStep listingId={id} categoryKey={categoryKey} packages={listing!.packages} extras={listing!.extras} />;
      case 3:
        return <DescriptionStep listing={listing!} />;
      case 4:
        return <RequirementsStep listing={listing!} />;
      case 5:
        return <GalleryStep listing={listing!} categoryKey={categoryKey} level={vendor.level} />;
      default: {
        const docs = await prisma.vendorDocument.findMany({
          where: { vendorId: vendor.id, OR: [{ listingId: null }, { listingId: id }] },
          select: { type: true },
        });
        return (
          <VerificationStep
            listingId={id}
            categoryKey={categoryKey}
            docsOnFile={docs.map((d) => d.type)}
            phone={vendor.phone ?? ""}
            payoutMethod={vendor.payoutMethod ?? ""}
            payoutAccount={vendor.payoutAccount ?? ""}
            vendorApproved={vendor.verificationStatus === "APPROVED"}
          />
        );
      }
    }
  }

  return (
    <WizardShell
      step={step}
      listingId={id}
      reached={listing.draftStep}
      notices={
        <>
          {saved && <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-dark">{t.wizard.saved}</p>}
          {listing.status === "LIVE" && (
            <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-dark">{t.vendor.editWarning}</p>
          )}
          {listing.rejectionReason && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger">{listing.rejectionReason}</p>
          )}
        </>
      }
    >
      {await body()}
    </WizardShell>
  );
}
