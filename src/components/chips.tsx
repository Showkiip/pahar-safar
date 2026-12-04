import Link from "next/link";
import { chipActive, chipClass, chipIdle } from "./ui";

export function ChipRow({ chips, label }: { chips: { href: string; label: string; active?: boolean }[]; label?: string }) {
  return (
    <nav aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {chips.map((chip) => (
        <Link
          key={chip.href}
          href={chip.href}
          aria-current={chip.active ? "page" : undefined}
          className={`${chipClass} ${chip.active ? chipActive : chipIdle}`}
        >
          {chip.label}
        </Link>
      ))}
    </nav>
  );
}
