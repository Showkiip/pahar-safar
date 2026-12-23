import Link from "next/link";
import { SiteFrame } from "@/components/site-frame";
import { btnPrimary, pageClass } from "@/components/ui";
import { t } from "@/lib/strings";

export default function NotFound() {
  // Rendered outside the site layout (also for admin pages someone may not open), so
  // it brings the site header and footer itself.
  return (
    <SiteFrame>
    <div className={`${pageClass} py-24 text-center`}>
      <h1 className="text-2xl font-bold">{t.common.notFound}</h1>
      <Link href="/" className={`${btnPrimary} mt-6`}>
        {t.common.goHome}
      </Link>
    </div>
    </SiteFrame>
  );
}
