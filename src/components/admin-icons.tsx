// Simple line icons for the admin console, drawn on a 24px grid. No client code, so
// server pages and client components can both use them.
const ICONS: Record<string, string> = {
  overview: "M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z",
  analytics: "M3 3v18h18M7 15l4-4 3 3 5-6",
  kyc: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM9 12l2 2 4-4",
  listings: "M4 4h16v16H4zM4 9h16M9 9v11",
  reviews: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  vendors: "M3 21V8l9-5 9 5v13M9 21v-7h6v7",
  bookings: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  requests: "M4 4h16v12H8l-4 4zM8 9h8M8 12h5",
  disputes: "M5 22V3M5 4h12l-2.5 4L17 12H5",
  reports: "M12 3 2 20h20zM12 10v4M12 17h.01",
  blog: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  users: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
  view: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  check: "M5 12l5 5L20 7",
  x: "M6 6l12 12M18 6L6 18",
  ban: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8",
  unlock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 7.5-2",
  undo: "M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  back: "M15 18l-6-6 6-6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5",
  offline: "M3 3l18 18M10.6 5.1A10 10 0 0 1 22 9M2 9a10 10 0 0 1 3.4-2.3M5 12.9a6 6 0 0 1 4-1.8M12 20h.01",
  hide: "M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A9 9 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9 9 0 0 0 5.4-1.6",
  doc: "M6 2h9l5 5v15H6zM14 2v6h6",
  plus: "M12 5v14M5 12h14",
  home: "M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a2 2 0 0 0 3.4 0",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  team: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
  shield: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM9 12l2 2 4-4",
  logout: "M9 21H5V3h4M16 17l5-5-5-5M21 12H9",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  arrow: "M5 12h14M13 5l7 7-7 7",
  chat: "M21 12a8 8 0 0 1-11.8 7L3 21l2-6.2A8 8 0 1 1 21 12zM8 11h.01M12 11h.01M16 11h.01",
};

export function Icon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={ICONS[name] ?? ICONS.overview} />
    </svg>
  );
}

export type ActionTone = "neutral" | "primary" | "danger";

// Small square buttons used for row actions in admin tables.
export function iconButtonClass(tone: ActionTone = "neutral") {
  const tones: Record<ActionTone, string> = {
    neutral: "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
    primary: "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700",
    danger: "text-slate-500 hover:bg-red-50 hover:text-red-600",
  };
  return `inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 ${tones[tone]}`;
}

// Text buttons with an icon, used in page headers and detail pages.
export function actionButtonClass(tone: ActionTone = "neutral") {
  const tones: Record<ActionTone, string> = {
    neutral: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
    primary: "bg-emerald-600 text-white hover:bg-emerald-700",
    danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
  };
  return `inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 ${tones[tone]}`;
}
