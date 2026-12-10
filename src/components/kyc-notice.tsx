import type { VerificationStatus } from "@prisma/client";
import Link from "next/link";
import { nextStep } from "@/lib/accounts";
import { t } from "@/lib/strings";
import { btnPrimary } from "./ui";

type Person = {
  email: string | null;
  emailVerifiedAt: Date | null;
  kyc: { status: VerificationStatus; note: string | null } | null;
};

// Shown wherever a missing step would block what the person wants to do next:
// confirming their email first, then the identity check.
export function KycNotice({ user, vendor = false }: { user: Person | null; vendor?: boolean }) {
  if (!user) return null;
  const step = nextStep(user);
  if (!step) return null;
  const k = t.kyc;
  const [text, href, label] =
    step === "email"
      ? [t.auth.verifyBanner(user.email ?? ""), "/verify-email", t.auth.resend]
      : [user.kyc?.status === "REJECTED" ? k.rejectedBanner(user.kyc.note ?? "") : vendor ? k.neededVendor : k.neededBanner, "/verification", k.start];
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
      <span>{text}</span>
      <Link href={href} className={`${btnPrimary} py-1.5`}>
        {label}
      </Link>
    </div>
  );
}
