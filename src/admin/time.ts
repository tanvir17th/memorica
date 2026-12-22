/**
 * Dates in the admin, always in Dhaka time (the team's), built from numbers
 * only, so the server's first render and the browser's agree whatever their
 * time zones and ICU versions (no hydration mismatch on Vercel, which runs in
 * UTC).
 */
export const ADMIN_TIME_ZONE = "Asia/Dhaka";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: ADMIN_TIME_ZONE, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23",
});

function pieces(v: string | Date) {
  const d = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return null;
  const p = Object.fromEntries(parts.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: Number(p.day), month: MONTHS[Number(p.month) - 1], year: p.year, time: `${p.hour.padStart(2, "0")}:${p.minute.padStart(2, "0")}` };
}

/** "23 Dec 2026, 14:05" (Dhaka time); `fallback` when there's no date. */
export function dateTime(v: string | Date | null | undefined, fallback = ""): string {
  const p = v ? pieces(v) : null;
  return p ? `${p.day} ${p.month} ${p.year}, ${p.time}` : fallback;
}

/** "23 Dec 2026" (Dhaka time). */
export function dateOnly(v: string | Date | null | undefined, fallback = ""): string {
  const p = v ? pieces(v) : null;
  return p ? `${p.day} ${p.month} ${p.year}` : fallback;
}
