import { t } from "@/lib/strings";
import { Tabs } from "./tabs";

export function VendorTabs({ active }: { active: "home" | "listings" | "bookings" | "analytics" }) {
  const v = t.vendor;
  return (
    <Tabs
      tabs={[
        { href: "/vendor", label: v.navHome, active: active === "home" },
        { href: "/vendor/listings", label: v.navListings, active: active === "listings" },
        { href: "/vendor/bookings", label: v.tabBookings, active: active === "bookings" },
        { href: "/vendor/analytics", label: v.navAnalytics, active: active === "analytics" },
      ]}
    />
  );
}
