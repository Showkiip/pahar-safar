import type { VerificationStatus } from "@prisma/client";
import Link from "next/link";
import { t } from "@/lib/strings";
import { btnPrimary } from "./ui";

// Shown wherever a missing or rejected identity check would block the next step.
export function KycNotice({ kyc, vendor = false }: { kyc: { status: VerificationStatus; note: string | null } | null; vendor?: boolean }) {
  if (kyc?.status === "PENDING" || kyc?.status === "APPROVED") return null;
  const k = t.kyc;
  const text = kyc?.status === "REJECTED" ? k.rejectedBanner(kyc.note ?? "") : vendor ? k.neededVendor : k.neededBanner;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
      <span>{text}</span>
      <Link href="/verification" className={`${btnPrimary} py-1.5`}>
        {k.start}
      </Link>
    </div>
  );
}
