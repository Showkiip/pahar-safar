import { redirect } from "next/navigation";
import { homeFor } from "@/lib/permissions";
import { requireUser, TWO_FACTOR_PATH } from "@/lib/session";

// Where sign-in lands when no page was asked for: each role's own dashboard.
export default async function AfterLoginPage() {
  const user = await requireUser("/after-login");
  // Staff without two-step sign-in set up (or not passed this session) finish it first.
  if (user.twoFactorPending) redirect(TWO_FACTOR_PATH);
  redirect(homeFor(user.role));
}
