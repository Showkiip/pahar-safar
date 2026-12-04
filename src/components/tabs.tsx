import Link from "next/link";

export function Tabs({ tabs }: { tabs: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav className="flex gap-4 overflow-x-auto sm:gap-6 border-b border-line text-sm font-semibold">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={`whitespace-nowrap border-b-2 pb-2 ${tab.active ? "border-accent text-accent" : "border-transparent text-muted"}`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
