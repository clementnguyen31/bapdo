// Validation of a partial daily entry, shared by POST /api/ingest and the manual form.

import { isValidIsoDate } from "./dates";

export const ENTRY_FIELDS = ["weight_kg", "kcal", "protein_g", "fat_g", "carbs_g", "steps"] as const;
export type EntryField = (typeof ENTRY_FIELDS)[number];

export type EntryPatch = { date: string } & Partial<Record<EntryField, number>>;

export type ParseResult = { ok: true; patch: EntryPatch } | { ok: false; error: string };

// Plausibility bounds, to catch unit mistakes (e.g. kJ instead of kcal, grams instead of kg).
const BOUNDS: Record<EntryField, [number, number]> = {
  weight_kg: [20, 300],
  kcal: [1, 10000],
  protein_g: [0, 1000],
  fat_g: [0, 1000],
  carbs_g: [0, 2000],
  steps: [0, 200000],
};

/**
 * Turns a raw value into a number, or `undefined` when the field should be left untouched.
 * Empty, null and zero values are treated as "not provided": an iOS Shortcut reports 0
 * when Health has no sample, and that must not overwrite a value entered by hand.
 * Accepts French decimals ("54,3") because Shortcuts formats numbers with the device locale.
 */
function toNumber(raw: unknown): number | undefined | "invalid" {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw === "string") {
    const cleaned = raw.trim().replace(/\s/g, "").replace(",", ".");
    if (cleaned === "") return undefined;
    raw = Number(cleaned);
  }
  if (typeof raw !== "number" || !Number.isFinite(raw)) return "invalid";
  return raw === 0 ? undefined : raw;
}

export function parseEntryInput(input: Record<string, unknown>): ParseResult {
  const date = typeof input.date === "string" ? input.date.trim() : "";
  if (!isValidIsoDate(date)) {
    return { ok: false, error: "date must be a valid YYYY-MM-DD string" };
  }

  const patch: EntryPatch = { date };
  for (const field of ENTRY_FIELDS) {
    const value = toNumber(input[field]);
    if (value === undefined) continue;
    if (value === "invalid") return { ok: false, error: `${field} must be a number` };

    const [min, max] = BOUNDS[field];
    if (value < min || value > max) {
      return { ok: false, error: `${field} must be between ${min} and ${max}` };
    }
    patch[field] = field === "steps" || field === "kcal" ? Math.round(value) : Math.round(value * 100) / 100;
  }
  return { ok: true, patch };
}
