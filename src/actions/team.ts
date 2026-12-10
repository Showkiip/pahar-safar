"use server";

import type { MembershipSide, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { canRespond, isMemberRole, MAX_COMPANIES, MAX_MEMBERS } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { normalizeIdentifier } from "@/lib/format";
import { notify } from "@/lib/notifications";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

const e = t.team.errors;

function done(): FormState {
  revalidatePath("/vendor/team");
  revalidatePath("/listing/[slug]", "page");
  return {};
}

// Locks the pair's row (or the company, when there is no row yet) so two requests
// for the same pair cannot both pass the checks.
async function lockCompany(tx: Prisma.TransactionClient, companyId: string) {
  await tx.$queryRaw`SELECT id FROM "Vendor" WHERE id = ${companyId} FOR UPDATE`;
}

type Ask = { companyId: string; memberId: string; role: string; side: MembershipSide };

// Shared by both directions. If the other side already asked, asking back accepts it.
async function ask({ companyId, memberId, role, side }: Ask): Promise<{ error?: string; notifyUserId?: string; accepted?: boolean }> {
  if (!isMemberRole(role)) return { error: e.role };
  return prisma.$transaction(async (tx) => {
    await lockCompany(tx, companyId);
    const existing = await tx.membership.findUnique({ where: { companyId_memberId: { companyId, memberId } } });
    if (existing?.status === "ACTIVE") return { error: e.already };
    if (existing?.status === "PENDING" && existing.requestedBy === side) return { error: e.alreadyAsked };

    const [members, companies] = await Promise.all([
      tx.membership.count({ where: { companyId, status: { not: "ENDED" } } }),
      tx.membership.count({ where: { memberId, status: { not: "ENDED" } } }),
    ]);
    const counted = existing?.status === "PENDING" ? 1 : 0;
    if (members - counted >= MAX_MEMBERS || companies - counted >= MAX_COMPANIES) return { error: e.limit };

    const accepting = existing?.status === "PENDING";
    await tx.membership.upsert({
      where: { companyId_memberId: { companyId, memberId } },
      create: { companyId, memberId, role, requestedBy: side },
      update: accepting ? { status: "ACTIVE" } : { role, status: "PENDING", requestedBy: side },
    });
    const other = await tx.vendor.findUnique({ where: { id: side === "COMPANY" ? memberId : companyId }, select: { userId: true } });
    return { notifyUserId: other?.userId, accepted: accepting };
  });
}

export async function inviteMember(_: FormState, fd: FormData): Promise<FormState> {
  const company = await requireVendor("/vendor/team");
  if (company.kind !== "COMPANY") return { error: e.notCompany };

  const where = normalizeIdentifier(String(fd.get("identifier") ?? ""));
  const user = where ? await prisma.user.findFirst({ where, include: { vendor: true } }) : null;
  if (!user?.vendor || user.vendor.kind !== "INDIVIDUAL") return { fieldErrors: { identifier: e.notFound } };
  if (user.vendor.id === company.id) return { fieldErrors: { identifier: e.self } };

  const result = await ask({ companyId: company.id, memberId: user.vendor.id, role: String(fd.get("role") ?? ""), side: "COMPANY" });
  if (result.error) return { error: result.error };
  if (result.notifyUserId) {
    await notify(result.notifyUserId, result.accepted ? "teamAccepted" : "teamInvite", { name: company.displayName }, "/vendor/team");
  }
  return done();
}

export async function requestToJoin(companyId: string, _: FormState, fd: FormData): Promise<FormState> {
  const member = await requireVendor("/vendor/team");
  if (member.kind !== "INDIVIDUAL") return { error: e.notIndividual };
  const company = await prisma.vendor.findFirst({ where: { id: companyId, kind: "COMPANY", verificationStatus: "APPROVED" } });
  if (!company) return { error: e.company };

  const result = await ask({ companyId, memberId: member.id, role: String(fd.get("role") ?? ""), side: "MEMBER" });
  if (result.error) return { error: result.error };
  if (result.notifyUserId) {
    await notify(result.notifyUserId, result.accepted ? "teamAccepted" : "teamRequest", { name: member.displayName }, "/vendor/team");
  }
  return done();
}

async function ownMembership(id: string) {
  const vendor = await requireVendor("/vendor/team");
  const membership = await prisma.membership.findUnique({
    where: { id },
    include: { company: { select: { userId: true, displayName: true } }, member: { select: { userId: true, displayName: true } } },
  });
  if (!membership || (membership.companyId !== vendor.id && membership.memberId !== vendor.id)) return null;
  const side: MembershipSide = membership.companyId === vendor.id ? "COMPANY" : "MEMBER";
  return { membership, side };
}

export async function answerMembership(id: string, accept: boolean): Promise<FormState> {
  const own = await ownMembership(id);
  if (!own || !canRespond(own.membership, own.side)) return { error: e.stale };
  const { count } = await prisma.membership.updateMany({
    where: { id, status: "PENDING", requestedBy: own.membership.requestedBy },
    data: { status: accept ? "ACTIVE" : "ENDED" },
  });
  if (!count) return { error: e.stale };
  if (accept) {
    const [me, them] = own.side === "COMPANY" ? [own.membership.company, own.membership.member] : [own.membership.member, own.membership.company];
    await notify(them.userId, "teamAccepted", { name: me.displayName }, "/vendor/team");
  }
  return done();
}

// Either side can end an active link, or take back a request it sent.
export async function endMembership(id: string): Promise<FormState> {
  const own = await ownMembership(id);
  if (!own) return { error: e.stale };
  const { count } = await prisma.membership.updateMany({
    where: { id, status: { in: ["ACTIVE", "PENDING"] } },
    data: { status: "ENDED" },
  });
  if (!count) return { error: e.stale };
  return done();
}
