import { t } from "@/lib/strings";
import { Icon } from "./admin-icons";

// Opens a vendor's PDF day-by-day plan in a new tab.
export function ItineraryPdfLink({ href, name }: { href: string; name: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="mt-2 flex items-center gap-2 rounded border border-slate-200 p-3 text-sm font-semibold text-accent hover:bg-slate-50"
    >
      <Icon name="doc" className="h-4 w-4 flex-none" />
      <span className="truncate">{t.requests.itineraryPdf(name)}</span>
    </a>
  );
}
