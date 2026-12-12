const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "12 Jun 2027" from "2027-06-12".
export function niceDate(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function dateRange(start: string, end: string) {
  return start === end ? niceDate(start) : `${niceDate(start)} – ${niceDate(end)}`;
}

export function addDays(day: string, n: number) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

// "2 days left", "5 hours left" until a request stops taking offers.
export function timeLeft(iso: string, now = Date.now()) {
  const mins = Math.round((Date.parse(iso) - now) / 60_000);
  if (mins <= 0) return null;
  if (mins < 60) return `${mins} min left`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours} hours left`;
  return `${Math.round(hours / 24)} days left`;
}

export function digitsOnly(text: string) {
  return text.replace(/[^\d]/g, "");
}

export function rupees(text: string) {
  const n = Number(digitsOnly(text));
  return n ? `Rs ${n.toLocaleString("en-US")}` : "";
}
