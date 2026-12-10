import { t } from "@/lib/strings";
import { Tabs } from "./tabs";

export function VendorTabs({ active }: { active: "home" | "listings" | "bookings" | "requests" | "team" | "analytics" }) {
  const v = t.vendor;
  return (
    <Tabs
      tabs={[
        { href: "/vendor", label: v.navHome, active: active === "home" },
        { href: "/vendor/listings", label: v.navListings, active: active === "listings" },
        { href: "/vendor/bookings", label: v.tabBookings, active: active === "bookings" },
        { href: "/vendor/requests", label: v.tabRequests, active: active === "requests" },
        { href: "/vendor/team", label: t.team.title, active: active === "team" },
        { href: "/vendor/analytics", label: v.navAnalytics, active: active === "analytics" },
        // Personal pages (identity check, password, notifications) are shared with tourists.
        { href: "/account", label: t.account.title, active: false },
      ]}
    />
  );
}
