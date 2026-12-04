import type { Metadata } from "next";
import { OverviewStep, WizardShell } from "@/components/wizard";
import { getLocationTree } from "@/lib/queries";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.vendor.createListing, robots: { index: false } };

export default async function NewListingPage() {
  await requireVendor("/vendor/listings/new");
  const nodes = await getLocationTree();
  return (
    <WizardShell step={1} listingId={null} reached={1}>
      <OverviewStep listing={null} nodes={nodes} />
    </WizardShell>
  );
}
