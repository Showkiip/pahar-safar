import Link from "next/link";
import { sendReport } from "@/actions/report";
import { ActionDialog } from "@/components/admin-actions";
import { inputClass } from "@/components/ui";
import { REPORT_CATEGORIES, REPORT_DETAILS_MAX, REPORT_DETAILS_MIN } from "@/lib/reports";
import { t } from "@/lib/strings";

function CategorySelect({ id }: { id: string }) {
  const r = t.reports;
  return (
    <div className="mt-4">
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {r.category}
        <span className="text-danger"> *</span>
      </label>
      <select id={id} name="category" required defaultValue="" className={inputClass}>
        <option value="" disabled>
          {r.category}
        </option>
        {REPORT_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {r.categories[c]}
          </option>
        ))}
      </select>
    </div>
  );
}

// "Report this listing" and "Report this vendor" on a listing page. Signed-out visitors
// get a link to sign in first; the owner and staff see nothing.
export function ReportButtons({ listingId, vendorId, signedIn, hidden, returnTo }: { listingId: string; vendorId: string; signedIn: boolean; hidden: boolean; returnTo: string }) {
  const r = t.reports;
  if (hidden) return null;
  if (!signedIn) {
    return (
      <p className="mt-4 text-sm">
        <Link href={`/login?callbackUrl=${encodeURIComponent(returnTo)}`} className="text-muted underline hover:text-ink">
          {r.signInToReport}
        </Link>
      </p>
    );
  }
  const reason = { label: r.detailsLabel, hint: r.detailsHint(REPORT_DETAILS_MIN, REPORT_DETAILS_MAX) };
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <ActionDialog
        action={sendReport.bind(null, "LISTING", listingId)}
        variant="button"
        tone="neutral"
        icon="reports"
        dialogIcon="reports"
        label={r.reportListing}
        title={r.listingTitle}
        body={r.body}
        reason={reason}
        confirmLabel={r.send}
        success={r.sent}
      >
        <CategorySelect id="report-category-listing" />
      </ActionDialog>
      <ActionDialog
        action={sendReport.bind(null, "VENDOR", vendorId)}
        variant="button"
        tone="neutral"
        icon="reports"
        dialogIcon="reports"
        label={r.reportVendor}
        title={r.vendorTitle}
        body={r.body}
        reason={reason}
        confirmLabel={r.send}
        success={r.sent}
      >
        <CategorySelect id="report-category-vendor" />
      </ActionDialog>
    </div>
  );
}
