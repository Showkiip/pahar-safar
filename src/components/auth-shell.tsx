import type { ReactNode } from "react";

// Two-panel card: a message on the left and the form on the right. Phones see only the form.
export function AuthShell({
  panel,
  title,
  intro,
  footer,
  children,
}: {
  panel: { heading: string; points: string[] };
  title: string;
  intro?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="-mb-16 bg-gray-50 px-4 py-8 md:py-14">
      <div className="mx-auto grid max-w-3xl overflow-hidden rounded-xl border border-line bg-white md:grid-cols-2">
        <div className="hidden bg-accent p-10 text-white md:block">
          <p className="text-2xl font-bold leading-snug">{panel.heading}</p>
          <ul className="mt-6 space-y-3 text-sm">
            {panel.points.map((point) => (
              <li key={point} className="flex gap-2">
                <span aria-hidden="true">✓</span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="p-6 sm:p-10">
          <h1 className="text-2xl font-bold">{title}</h1>
          {intro && <p className="mt-2 text-sm text-muted">{intro}</p>}
          <div className="mt-6">{children}</div>
          {footer && <p className="mt-6 text-center text-sm text-muted">{footer}</p>}
        </div>
      </div>
    </div>
  );
}
