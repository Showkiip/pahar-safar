import type { Role } from "@prisma/client";
import { isStaff } from "@/lib/permissions";
import { t } from "@/lib/strings";
import { Tabs } from "./tabs";

export type AccountSection = "overview" | "bookings" | "requests" | "notifications" | "verification" | "settings";

// The same tabs on every personal page. Vendors and staff also get a way back to
// their own work area; staff have no bookings or identity check of their own.
export function AccountNav({ active, role }: { active: AccountSection; role: Role }) {
  const n = t.account.nav;
  const staff = isStaff(role);
  const tabs: { href: string; label: string; active: boolean }[] = [
    { href: "/account", label: n.overview, active: active === "overview" },
    ...(staff
      ? []
      : [
          { href: "/bookings", label: n.bookings, active: active === "bookings" },
          { href: role === "VENDOR" ? "/vendor/requests" : "/requests", label: n.requests, active: active === "requests" },
        ]),
    { href: "/notifications", label: n.notifications, active: active === "notifications" },
    ...(staff ? [] : [{ href: "/verification", label: n.verification, active: active === "verification" }]),
    { href: "/account/settings", label: n.settings, active: active === "settings" },
    ...(role === "VENDOR" ? [{ href: "/vendor", label: n.vendor, active: false }] : []),
    ...(staff ? [{ href: "/admin", label: n.admin, active: false }] : []),
  ];
  return <Tabs tabs={tabs} />;
}
