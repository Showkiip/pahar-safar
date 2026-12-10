import { redirect } from "next/navigation";
import { homeFor } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

// Where sign-in lands when no page was asked for: each role's own dashboard.
export default async function AfterLoginPage() {
  const user = await requireUser("/after-login");
  redirect(homeFor(user.role));
}
