// French number and date formatting for the UI.

import { parseIsoDate } from "./dates";

const MINUS = "−"; // typographic minus sign

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(Math.abs(value))
    .replace(/ | /g, " "); // thin space as thousands separator
}

export function formatNumber(value: number | null, decimals = 0): string {
  if (value === null) return "—";
  return (value < 0 && fmt(value, decimals) !== fmt(0, decimals) ? MINUS : "") + fmt(value, decimals);
}

/** Always shows the sign: +0,16 / −0,12 / 0,00. */
export function formatSigned(value: number | null, decimals = 0): string {
  if (value === null) return "—";
  const text = fmt(value, decimals);
  if (text === fmt(0, decimals)) return text;
  return (value > 0 ? "+" : MINUS) + text;
}

export function formatDayMonth(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    parseIsoDate(iso),
  );
}

export function formatShortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}
