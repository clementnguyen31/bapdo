// In-memory data used in development when SUPABASE_URL is not set,
// so the UI can be tried without a database. Never used in production.

import { addDays, todayInTimeZone, weekStartOf } from "./dates";
import type { EntryPatch } from "./entry-input";
import type { DailyEntry, HistoryWeek, Settings } from "./metrics";

type DemoStore = { entries: Map<string, DailyEntry>; history: HistoryWeek[]; settings: Settings };

const HISTORY: [string, number][] = [
  ["2026-08-24", 53.86], ["2026-08-31", 54.03], ["2026-09-07", 54.08], ["2026-09-14", 54.43],
  ["2026-09-21", 54.3], ["2026-09-28", 54.41], ["2026-10-12", 54.25], ["2026-10-19", 54.29],
  ["2026-10-26", 54.33], ["2026-11-02", 54.53], ["2026-11-09", 54.34],
];

function seedEntries(): Map<string, DailyEntry> {
  // A few plausible days for the current week, so every section has something to show.
  const today = todayInTimeZone("Europe/Paris");
  const monday = weekStartOf(today);
  const entries = new Map<string, DailyEntry>();
  const weights = [54.4, 54.6, null, 54.5, 54.7, 54.6, 54.5];
  const kcals = [2350, 2480, 2290, 2410, 2520, 2200, 2400];
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    if (date >= today) break;
    entries.set(date, {
      date,
      weight_kg: weights[i],
      kcal: kcals[i],
      protein_g: 98 + i * 2,
      fat_g: 76 + (i % 3) * 4,
      carbs_g: 300 + i * 5,
      steps: 7000 + i * 600,
    });
  }
  return entries;
}

const globalStore = globalThis as unknown as { __demoStore?: DemoStore };

export function demoStore(): DemoStore {
  globalStore.__demoStore ??= {
    entries: seedEntries(),
    history: HISTORY.map(([week_start, avg_weight_kg]) => ({ week_start, avg_weight_kg })),
    settings: { target_kcal: 2400, protein_g: 105, fat_g: 80, carbs_g: 315, weekly_tolerance_kcal: 300 },
  };
  return globalStore.__demoStore;
}

export function demoUpsert(patch: EntryPatch) {
  const { entries } = demoStore();
  const previous = entries.get(patch.date) ?? {
    date: patch.date, weight_kg: null, kcal: null, protein_g: null, fat_g: null, carbs_g: null, steps: null,
  };
  entries.set(patch.date, { ...previous, ...patch });
}
