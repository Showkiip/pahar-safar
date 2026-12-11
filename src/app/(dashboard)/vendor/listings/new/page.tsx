import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { LimitsPanel, StandingPanel } from "@/components/vendor-limits";
import { OverviewStep, WizardShell } from "@/components/wizard";
import { getLocationTree } from "@/lib/queries";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";
import { canCreateListing } from "@/lib/vendor-status";

export const metadata: Metadata = { title: t.vendor.createListing, robots: { index: false } };

export default async function NewListingPage() {
  const vendor = await requireVendor("/vendor/listings/new");
  const allowance = await canCreateListing(vendor);

  // Explained up front, so nobody fills in a long form they cannot submit.
  if (!allowance.ok) {
    return (
      <PageBody width="max-w-3xl">
        <PageHeader
          title={t.limits.blockedTitle}
          description={allowance.reason === "standing" ? t.limits.restricted : t.limits.full(allowance.limit ?? 0)}
          back={{ href: "/vendor/listings", label: t.limits.backToListings }}
        />
        <div className="space-y-4">
          {allowance.reason === "standing" ? (
            <StandingPanel standing={vendor.cancelStanding} recent={vendor.recentCancellations} />
          ) : (
            <LimitsPanel level={vendor.level} used={allowance.used} />
          )}
          <div className="flex flex-wrap gap-2">
            {vendor.level === "NEW" && vendor.verificationStatus !== "APPROVED" && allowance.reason === "limit" && (
              <Link href="/verification" className={btnPrimary}>{t.limits.verifyCta}</Link>
            )}
            <Link href="/vendor/listings" className={btnSecondary}>{t.limits.backToListings}</Link>
          </div>
        </div>
      </PageBody>
    );
  }

  const nodes = await getLocationTree();
  return (
    <WizardShell step={1} listingId={null} reached={1}>
      <OverviewStep listing={null} nodes={nodes} />
    </WizardShell>
  );
}
