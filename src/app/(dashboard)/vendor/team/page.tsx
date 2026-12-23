import type { MembershipSide } from "@prisma/client";
import type { Metadata } from "next";
import { answerMembership, endMembership, inviteMember, requestToJoin } from "@/actions/team";
import { ActionButton, ActionForm, SelectInput, SubmitButton, TextInput } from "@/components/form";
import { btnSecondary, cardClass, inputClass } from "@/components/ui";
import { Person } from "@/components/admin-ui";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { MEMBER_ROLES, providerLabel } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { requireVendor } from "@/lib/session";
import { MessageButton } from "@/components/message-button";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.team.title, robots: { index: false } };

type Props = { searchParams: Promise<{ q?: string }> };

const roleOptions = MEMBER_ROLES.map((role) => ({ value: role, label: t.accounts.memberRoles[role] }));

export default async function TeamPage({ searchParams }: Props) {
  const vendor = await requireVendor("/vendor/team");
  const tm = t.team;
  const isCompany = vendor.kind === "COMPANY";
  const side: MembershipSide = isCompany ? "COMPANY" : "MEMBER";
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);

  const links = await prisma.membership.findMany({
    where: { ...(isCompany ? { companyId: vendor.id } : { memberId: vendor.id }), status: { not: "ENDED" } },
    orderBy: { updatedAt: "desc" },
    include: {
      company: { select: { displayName: true, kind: true, providerType: true } },
      member: { select: { displayName: true, kind: true, providerType: true } },
    },
  });
  const other = (link: (typeof links)[number]) => (isCompany ? link.member : link.company);
  const active = links.filter((l) => l.status === "ACTIVE");
  const incoming = links.filter((l) => l.status === "PENDING" && l.requestedBy !== side);
  const outgoing = links.filter((l) => l.status === "PENDING" && l.requestedBy === side);

  const linkStatus = new Map(links.map((l) => [l.companyId, l.status]));
  const results =
    !isCompany && q.length >= 2
      ? await prisma.vendor.findMany({
          where: { kind: "COMPANY", verificationStatus: "APPROVED", displayName: { contains: q } },
          orderBy: { displayName: "asc" },
          take: 10,
          select: { id: true, displayName: true, kind: true, providerType: true },
        })
      : [];

  const row = (link: (typeof links)[number], actions: React.ReactNode) => {
    const them = other(link);
    return (
      <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
        <Person name={them.displayName} sub={`${providerLabel(them.kind, them.providerType)} · ${t.accounts.memberRoles[link.role]}`} />
        <div className="flex flex-wrap gap-2">{actions}</div>
      </li>
    );
  };

  return (
    <PageBody width="max-w-5xl">
      <PageHeader title={tm.title} description={isCompany ? tm.companyIntro : tm.memberIntro} />

      {incoming.length > 0 && (
        <section className={`${cardClass} mb-6`}>
          <h2 className="text-base font-semibold text-ink">{tm.incoming}</h2>
          <ul className="mt-2 divide-y divide-line">
            {incoming.map((link) =>
              row(
                link,
                <>
                  <ActionButton action={answerMembership.bind(null, link.id, true)} variant="primary">{tm.accept}</ActionButton>
                  <ActionButton action={answerMembership.bind(null, link.id, false)}>{tm.decline}</ActionButton>
                </>,
              ),
            )}
          </ul>
        </section>
      )}

      <section className={`${cardClass} mb-6`}>
        <h2 className="text-base font-semibold text-ink">{isCompany ? tm.members : tm.companies}</h2>
        {active.length === 0 && <p className="mt-2 text-sm text-muted">{isCompany ? tm.noMembers : tm.noCompanies}</p>}
        <ul className="mt-2 divide-y divide-line">
          {active.map((link) =>
            row(
              link,
              <>
                <MessageButton kind="TEAM" refId={link.id} />
                <ActionButton action={endMembership.bind(null, link.id)}>{isCompany ? tm.remove : tm.leave}</ActionButton>
              </>,
            ),
          )}
        </ul>
      </section>

      {outgoing.length > 0 && (
        <section className={`${cardClass} mb-6`}>
          <h2 className="text-base font-semibold text-ink">{tm.outgoing}</h2>
          <ul className="mt-2 divide-y divide-line">
            {outgoing.map((link) => row(link, <ActionButton action={endMembership.bind(null, link.id)}>{tm.cancel}</ActionButton>))}
          </ul>
        </section>
      )}

      {isCompany ? (
        <section className={`${cardClass} mb-6`}>
          <h2 className="mb-4 text-base font-semibold text-ink">{tm.invite}</h2>
          {/* The hint sits under the whole row, so the field, the role and the button line up. */}
          <ActionForm action={inviteMember} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-start">
            <TextInput name="identifier" label={tm.identifier} mark="required" autoComplete="off" />
            <SelectInput name="role" label={tm.role} mark="required" options={roleOptions} defaultValue="GUIDE" />
            <div className="sm:pt-[26px]">
              <SubmitButton>{tm.sendInvite}</SubmitButton>
            </div>
            <p className="text-sm text-muted sm:col-span-3">{tm.inviteHint}</p>
          </ActionForm>
        </section>
      ) : (
        <section className={`${cardClass} mb-6`}>
          <h2 className="text-base font-semibold text-ink">{tm.findCompany}</h2>
          <p className="mt-1 text-sm text-muted">{tm.findHint}</p>
          <form action="/vendor/team" className="mt-3 flex gap-2">
            <input name="q" type="search" defaultValue={q} aria-label={tm.findCompany} className={inputClass} minLength={2} maxLength={60} />
            <button type="submit" className={btnSecondary}>{tm.search}</button>
          </form>
          {q.length >= 2 && results.length === 0 && <p className="mt-3 text-sm text-muted">{tm.noResults}</p>}
          <ul className="mt-2 divide-y divide-line">
            {results.map((company) => (
              <li key={company.id} className="flex flex-wrap items-end justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{company.displayName}</p>
                  <p className="text-muted">{providerLabel(company.kind, company.providerType)}</p>
                </div>
                {linkStatus.has(company.id) ? (
                  <span className="text-muted">{linkStatus.get(company.id) === "ACTIVE" ? tm.linked : tm.pendingLabel}</span>
                ) : (
                  <ActionForm action={requestToJoin.bind(null, company.id)} className="flex items-end gap-2">
                    <SelectInput name="role" label={tm.role} options={roleOptions} defaultValue={vendor.providerType === "DRIVER" ? "DRIVER" : vendor.providerType === "TOUR_OPERATOR" ? "TOUR_OPERATOR" : "GUIDE"} />
                    <SubmitButton variant="secondary">{tm.askToJoin}</SubmitButton>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </PageBody>
  );
}
