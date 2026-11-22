// Date helpers working on ISO date strings ("YYYY-MM-DD").
// All arithmetic is done in UTC so that daylight-saving changes never shift a day.

const DAY_MS = 24 * 60 * 60 * 1000;

export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return toIsoDate(new Date(parseIsoDate(iso).getTime() + days * DAY_MS));
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime()) / DAY_MS);
}

/** Monday of the week containing the given date (weeks run Monday → Sunday). */
export function weekStartOf(iso: string): string {
  const dayOfWeek = parseIsoDate(iso).getUTCDay(); // 0 = Sunday, 1 = Monday, …
  const offset = (dayOfWeek + 6) % 7; // days since Monday
  return addDays(iso, -offset);
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toIsoDate(parseIsoDate(value)) === value;
}

/** Today's date as seen in the given IANA time zone. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  // The en-CA locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
