// Reports about listings and vendor profiles. Shared by the website's actions and the
// mobile API. "Open" means resolvedAt is null; outcome and resolvedAt are set together.
import type { ReportTarget } from "@prisma/client";
import { prisma } from "./db";
import type { FormState } from "./form";
import { notify, notifyAdmins } from "./notifications";
import { rateLimit } from "./rate-limit";
import {
  parseCategory,
  parseReportOutcome,
  parseTarget,
  REPORT_DETAILS_MAX,
  REPORT_DETAILS_MIN,
  reportBlocker,
  reportDetailsError,
  REPORTS_PER_DAY,
  RESOLUTION_NOTE_MAX,
  RESOLUTION_NOTE_MIN,
} from "./reports";
import { t } from "./strings";
import { resolutionNoteError } from "./disputes";

const e = t.reports.errors;

// What a report is about: a live listing (and its vendor), or a vendor directly.
async function findTarget(target: ReportTarget, id: string) {
  if (target === "LISTING") {
    const listing = await prisma.listing.findFirst({
      where: { id, status: "LIVE" },
      select: { id: true, title: true, vendor: { select: { id: true, userId: true, displayName: true, user: { select: { deletedAt: true } } } } },
    });
    return listing && { listingId: listing.id, name: listing.title, vendor: listing.vendor };
  }
  const vendor = await prisma.vendor.findUnique({
    where: { id },
    select: { id: true, userId: true, displayName: true, user: { select: { deletedAt: true } } },
  });
  return vendor && { listingId: null, name: vendor.displayName, vendor };
}

// Whether the reporter's own business and the reported one are linked as a team, in
// either direction (a company and its member). Ended or unanswered links do not count.
export async function onSameTeam(userId: string, vendorId: string) {
  const mine = await prisma.vendor.findUnique({ where: { userId }, select: { id: true } });
  if (!mine || mine.id === vendorId) return false;
  const link = await prisma.membership.findFirst({
    where: {
      status: "ACTIVE",
      OR: [
        { companyId: vendorId, memberId: mine.id },
        { companyId: mine.id, memberId: vendorId },
      ],
    },
    select: { id: true },
  });
  return link !== null;
}

export async function sendReportFor(user: { id: string; name: string }, targetValue: unknown, targetId: string, fd: FormData): Promise<FormState> {
  const target = parseTarget(targetValue);
  if (!target) return { error: e.stale };
  const category = parseCategory(fd.get("category"));
  const details = String(fd.get("reason") ?? fd.get("details") ?? "").trim();
  const fieldErrors: Record<string, string> = {};
  if (!category) fieldErrors.category = e.category;
  if (reportDetailsError(details)) fieldErrors.reason = e.details(REPORT_DETAILS_MIN, REPORT_DETAILS_MAX);
  if (!category || Object.keys(fieldErrors).length) return { error: fieldErrors.category, fieldErrors };

  const found = await findTarget(target, targetId);
  if (!found) return { error: e.stale };
  const blocker = reportBlocker({
    reporterId: user.id,
    vendorUserId: found.vendor.userId,
    vendorDeleted: !!found.vendor.user.deletedAt,
    sameTeam: await onSameTeam(user.id, found.vendor.id),
  });
  if (blocker) return { error: blocker };

  // One open report per person on the same listing or vendor is enough.
  const already = await prisma.report.findFirst({
    where: { reporterId: user.id, target, vendorId: found.vendor.id, listingId: found.listingId, resolvedAt: null },
    select: { id: true },
  });
  if (already) return { notice: t.reports.already };
  if (!(await rateLimit(`report:${user.id}`, REPORTS_PER_DAY, 86400))) return { error: e.tooMany(REPORTS_PER_DAY) };

  const report = await prisma.report.create({
    data: { target, vendorId: found.vendor.id, listingId: found.listingId, reporterId: user.id, category, details },
    select: { id: true },
  });
  await notify(user.id, "reportReceived", { listing: found.name }, "/account");
  await notifyAdmins(
    "reportNew",
    { name: user.name, listing: found.name, reason: t.reports.categories[category] },
    `/admin/reports/${report.id}`,
    "reports.manage",
  );
  return { notice: t.reports.sent };
}

// Staff close a report once, as action taken or no action, with a note the reporter sees.
export async function resolveReportFor(staff: { id: string }, reportId: string, outcomeValue: unknown, fd: FormData): Promise<FormState> {
  const r = t.admin.reportAdmin;
  const outcome = parseReportOutcome(outcomeValue);
  if (!outcome) return { error: t.admin.stale };
  const note = String(fd.get("reason") ?? "").trim();
  if (resolutionNoteError(note)) return { fieldErrors: { reason: r.noteError(RESOLUTION_NOTE_MIN, RESOLUTION_NOTE_MAX) } };

  const { count } = await prisma.report.updateMany({
    where: { id: reportId, resolvedAt: null },
    data: { outcome, note, resolvedById: staff.id, resolvedAt: new Date() },
  });
  if (count !== 1) return { error: t.admin.stale };

  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: { reporterId: true, listing: { select: { title: true } }, vendor: { select: { displayName: true } } },
  });
  if (report) await notify(report.reporterId, "reportResolved", { listing: report.listing?.title ?? report.vendor.displayName, reason: note }, "/account");
  return {};
}
