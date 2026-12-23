"use client";

import { btnPrimary, pageClass } from "@/components/ui";
import { t } from "@/lib/strings";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className={`${pageClass} py-24 text-center`}>
      <h1 className="text-2xl font-bold">{t.common.somethingWrong}</h1>
      <button type="button" onClick={reset} className={`${btnPrimary} mt-6`}>
        {t.common.tryAgain}
      </button>
    </div>
  );
}
