import Link from "next/link";
import { btnPrimary, pageClass } from "@/components/ui";
import { t } from "@/lib/strings";

// Public pages: shown inside the site layout, which already has the header and footer.
export default function SiteNotFound() {
  return (
    <div className={`${pageClass} py-24 text-center`}>
      <h1 className="text-2xl font-bold">{t.common.notFound}</h1>
      <Link href="/" className={`${btnPrimary} mt-6`}>
        {t.common.goHome}
      </Link>
    </div>
  );
}
