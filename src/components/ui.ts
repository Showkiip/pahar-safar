// Shared class names, so buttons, fields and cards look the same on every page.
const btnBase =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

export const btnPrimary = `${btnBase} bg-accent text-white shadow-sm hover:bg-accent-dark`;
export const btnSecondary = `${btnBase} border border-slate-300 bg-white text-ink shadow-sm hover:bg-slate-50 hover:border-slate-400`;
export const btnDark = `${btnBase} bg-ink text-white shadow-sm hover:bg-black`;
export const btnDanger = `${btnBase} border border-red-200 bg-white text-red-700 shadow-sm hover:bg-red-50`;
// A smaller button for rows and cards.
export const btnSmall = "min-h-8 px-3 py-1.5 text-[13px]";

export const inputClass =
  "block w-full min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-ink shadow-sm transition placeholder:text-slate-400 hover:border-slate-400 focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm";
export const chipClass = "whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition-colors";
export const chipActive = "border-accent bg-accent text-white";
export const chipIdle = "border-line bg-white text-ink hover:border-ink";
export const pageClass = "mx-auto w-full max-w-6xl px-4 sm:px-6";
export const cardClass = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
