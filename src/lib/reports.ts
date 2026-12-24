// Reporting a listing or a vendor profile: anyone signed in can tell staff about a scam,
// a request to pay or talk off the site, a fake or misleading listing, and so on. Staff
// look, act where needed (on the vendor's or listing's admin page), and close the report
// with a note the reporter sees. The vendor is not told who reported them.
import type { ReportCategory, ReportOutcome, ReportTarget } from "@prisma/client";
import { RESOLUTION_NOTE_MAX, RESOLUTION_NOTE_MIN } from "./disputes";
import { t } from "./strings";

export const REPORT_DETAILS_MIN = 20;
export const REPORT_DETAILS_MAX = 500;
// Reports one person can send in a day, so the queue cannot be flooded.
export const REPORTS_PER_DAY = 5;

export const REPORT_CATEGORIES: ReportCategory[] = ["SCAM", "OFF_SITE", "MISLEADING", "INAPPROPRIATE", "SAFETY", "OTHER"];
export const REPORT_TARGETS: ReportTarget[] = ["LISTING", "VENDOR"];
export const REPORT_OUTCOMES: ReportOutcome[] = ["ACTION_TAKEN", "NO_ACTION"];

export { RESOLUTION_NOTE_MAX, RESOLUTION_NOTE_MIN };

const pick = <T extends string>(list: readonly T[], value: unknown): T | null => (list as readonly unknown[]).includes(value) ? (value as T) : null;
export const parseCategory = (value: unknown) => pick(REPORT_CATEGORIES, value);
export const parseTarget = (value: unknown) => pick(REPORT_TARGETS, value);
export const parseReportOutcome = (value: unknown) => pick(REPORT_OUTCOMES, value);

export function reportDetailsError(details: string) {
  const length = details.trim().length;
  return length < REPORT_DETAILS_MIN || length > REPORT_DETAILS_MAX;
}

// Why this person cannot report this vendor, or null when they can. Vendors cannot
// report themselves or a business on their own team (a company and its active members),
// and a deleted business has nothing left to report.
export function reportBlocker(r: { reporterId: string; vendorUserId: string; vendorDeleted: boolean; sameTeam: boolean }) {
  const e = t.reports.errors;
  if (r.reporterId === r.vendorUserId) return e.own;
  if (r.sameTeam) return e.team;
  if (r.vendorDeleted) return e.gone;
  return null;
}

// Staff close a report once.
export function canResolveReport(r: { outcome: string | null }) {
  return r.outcome === null;
}
