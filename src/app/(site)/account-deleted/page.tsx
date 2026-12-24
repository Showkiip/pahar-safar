import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { btnDark } from "@/components/ui";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.account.deletion.doneTitle, robots: { index: false } };

export default function AccountDeletedPage() {
  const d = t.account.deletion;
  return (
    <AuthShell panel={t.auth.panel} title={d.doneTitle}>
      <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">{d.doneBody}</p>
      <Link href="/" className={`${btnDark} w-full`}>{d.home}</Link>
    </AuthShell>
  );
}
