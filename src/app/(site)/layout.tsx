import type { ReactNode } from "react";
import { SiteFrame } from "@/components/site-frame";

// The public site: shop header and footer. The admin area has its own layout.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <SiteFrame>{children}</SiteFrame>;
}
