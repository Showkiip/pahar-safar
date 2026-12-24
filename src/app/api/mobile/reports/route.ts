import { fail, ok, readForm, signedIn } from "@/lib/mobile-api";
import { sendReportFor } from "@/lib/report-service";
import { REPORT_CATEGORIES, REPORT_DETAILS_MAX, REPORT_DETAILS_MIN } from "@/lib/reports";
import { t } from "@/lib/strings";

// The choices for the report screen, with the website's wording.
export const GET = signedIn(async () =>
  ok({
    categories: REPORT_CATEGORIES.map((value) => ({ value, label: t.reports.categories[value] })),
    min: REPORT_DETAILS_MIN,
    max: REPORT_DETAILS_MAX,
    intro: t.reports.body,
  }),
);

// { target: "LISTING" | "VENDOR", id, category, details } sends a report.
export const POST = signedIn(async (user, request) => {
  const fd = await readForm(request);
  const result = await sendReportFor({ id: user.id, name: user.name }, fd.get("target"), String(fd.get("id") ?? ""), fd);
  if (result.error || result.fieldErrors) return fail(400, result.error ?? Object.values(result.fieldErrors ?? {})[0] ?? "", result.fieldErrors);
  return ok({ notice: result.notice });
});
