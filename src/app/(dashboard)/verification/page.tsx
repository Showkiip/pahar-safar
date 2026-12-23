import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KycForm } from "@/components/kyc-form";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { cardClass } from "@/components/ui";
import { formatIdNumber, kycState } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { isStaff } from "@/lib/permissions";
import { toDateString, todayInPakistan } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.kyc.title, robots: { index: false } };

const STATUS_STYLE = {
  UNSUBMITTED: "border-slate-200 bg-white text-ink",
  PENDING: "border-amber-200 bg-amber-50 text-amber-900",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-900",
  REJECTED: "border-red-200 bg-red-50 text-red-800",
} as const;

export default async function VerificationPage() {
  const user = await requireUser("/verification");
  if (isStaff(user.role)) redirect("/admin");
  const kyc = await prisma.kyc.findUnique({ where: { userId: user.id }, include: { documents: { select: { type: true } } } });
  const k = t.kyc;
  const state = kycState(kyc);
  const kind = user.vendor?.kind ?? null;
  const addingBusiness = kind === "COMPANY" && state === "APPROVED" && !kyc?.registrationNumber;
  const showForm = state !== "APPROVED" || addingBusiness;

  return (
    <PageBody width="max-w-4xl">
      <PageHeader
        title={k.title}
        description={k.intro}
      />

      <div className={`rounded-lg border p-4 text-sm font-medium ${STATUS_STYLE[addingBusiness ? "UNSUBMITTED" : state]}`}>
        {addingBusiness ? k.companyIntro : k.status[state]}
        {state === "REJECTED" && kyc?.note && <p className="mt-1 font-normal">{kyc.note}</p>}
      </div>

      {kyc && !showForm && (
        <dl className={`${cardClass} mt-4 grid gap-2 text-sm sm:grid-cols-[180px_1fr]`}>
          <dt className="text-muted">{k.legalName}</dt>
          <dd>{kyc.legalName}</dd>
          <dt className="text-muted">{k.idType}</dt>
          {/* Only the last digits, in case someone looks over the person's shoulder. */}
          <dd>{k.idTypes[kyc.idType]} ····{formatIdNumber(kyc.idType, kyc.idNumber).slice(-4)}</dd>
          {kyc.businessLegalName && (
            <>
              <dt className="text-muted">{k.businessLegalName}</dt>
              <dd>{kyc.businessLegalName}</dd>
            </>
          )}
        </dl>
      )}
      {state === "APPROVED" && !addingBusiness && <p className="mt-3 text-sm text-muted">{k.approvedText}</p>}

      {showForm && (
        <div className="mt-6">
          <KycForm
            kind={kind}
            today={todayInPakistan()}
            resubmit={Boolean(kyc)}
            docsOnFile={kyc ? { idType: kyc.idType, types: kyc.documents.map((d) => d.type) } : null}
            defaults={{
              legalName: kyc?.legalName ?? user.name,
              idType: kyc?.idType ?? "CNIC",
              idNumber: kyc ? formatIdNumber(kyc.idType, kyc.idNumber) : "",
              nationality: kyc?.idType === "PASSPORT" ? kyc.nationality : "",
              dateOfBirth: kyc ? toDateString(kyc.dateOfBirth) : "",
              businessLegalName: kyc?.businessLegalName ?? "",
              registrationNumber: kyc?.registrationNumber ?? "",
              tourismLicenseNumber: kyc?.tourismLicenseNumber ?? "",
              businessAddress: kyc?.businessAddress ?? "",
            }}
          />
        </div>
      )}
    </PageBody>
  );
}
