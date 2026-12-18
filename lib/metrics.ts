// Pure business logic for the dashboard. No I/O here, so everything is unit-testable.

import { addDays, daysBetween, parseIsoDate, weekStartOf } from "./dates";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DailyEntry = {
  date: string; // YYYY-MM-DD
  weight_kg: number | null;
  kcal: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_g: number | null;
  steps: number | null;
};

export type Settings = {
  target_kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  weekly_tolerance_kcal: number;
};

export type HistoryWeek = {
  week_start: string; // Monday, YYYY-MM-DD
  avg_weight_kg: number;
};

export type WeekSummary = {
  weekStart: string;
  /** Mean weight of the week, from daily weigh-ins or, failing that, from weekly_history. */
  avgWeight: number | null;
  /** Number of daily weigh-ins; null when the weight comes from weekly_history. */
  weighIns: number | null;
  /** avgWeight − avgWeight of the previous calendar week (null if either is missing). */
  delta: number | null;
  kcalDays: number;
  kcalTotal: number;
  avgKcal: number | null;
  /** sum(kcal) − target_kcal × days logged (null if no day logged). */
  gap: number | null;
  avgProtein: number | null;
  avgFat: number | null;
  avgCarbs: number | null;
  /** A week needs at least MIN_TRACKED_DAYS days of kcal to be used by the rules. */
  tracked: boolean;
};

export const MIN_TRACKED_DAYS = 4;
export const TARGET_PACE_MIN_KG = 0.1;
export const TARGET_PACE_MAX_KG = 0.15;
export const TARGET_PACE_START = "2026-08-30";

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function presentValues(entries: DailyEntry[], key: keyof Omit<DailyEntry, "date">): number[] {
  return entries.map((entry) => entry[key]).filter((value): value is number => value !== null);
}

function entriesOfWeek(entries: DailyEntry[], weekStart: string): DailyEntry[] {
  const weekEnd = addDays(weekStart, 6);
  return entries.filter((entry) => entry.date >= weekStart && entry.date <= weekEnd);
}

// ---------------------------------------------------------------------------
// Weekly aggregation
// ---------------------------------------------------------------------------

/** Aggregates the daily entries of one week. `delta` is filled in by buildWeeks. */
export function summarizeWeek(
  weekStart: string,
  entries: DailyEntry[],
  settings: Settings,
  historyWeight: number | null = null,
): WeekSummary {
  const weekEntries = entriesOfWeek(entries, weekStart);
  const weights = presentValues(weekEntries, "weight_kg");
  const kcalEntries = weekEntries.filter((entry) => entry.kcal !== null);
  const kcalDays = kcalEntries.length;
  const kcalTotal = presentValues(kcalEntries, "kcal").reduce((sum, value) => sum + value, 0);

  // Daily weigh-ins take precedence over the imported weekly history.
  const hasWeighIns = weights.length > 0;
  const avgWeight = hasWeighIns ? mean(weights) : historyWeight;

  return {
    weekStart,
    avgWeight,
    weighIns: hasWeighIns || historyWeight === null ? weights.length : null,
    delta: null,
    kcalDays,
    kcalTotal,
    avgKcal: kcalDays > 0 ? kcalTotal / kcalDays : null,
    gap: kcalDays > 0 ? kcalTotal - settings.target_kcal * kcalDays : null,
    // Macro averages are taken over the days where nutrition was logged.
    avgProtein: mean(presentValues(kcalEntries, "protein_g")),
    avgFat: mean(presentValues(kcalEntries, "fat_g")),
    avgCarbs: mean(presentValues(kcalEntries, "carbs_g")),
    tracked: kcalDays >= MIN_TRACKED_DAYS,
  };
}

/**
 * Builds one summary per calendar week, oldest first, from the first week with data
 * up to the week containing `today` (empty weeks included so deltas stay honest).
 */
export function buildWeeks(
  entries: DailyEntry[],
  history: HistoryWeek[],
  settings: Settings,
  today: string,
): WeekSummary[] {
  const historyByWeek = new Map(history.map((week) => [weekStartOf(week.week_start), week.avg_weight_kg]));
  const currentWeek = weekStartOf(today);

  const knownWeeks = [...historyByWeek.keys(), ...entries.map((entry) => weekStartOf(entry.date))];
  const firstWeek = knownWeeks.length > 0 ? knownWeeks.sort()[0] : currentWeek;

  const weeks: WeekSummary[] = [];
  for (let weekStart = firstWeek; weekStart <= currentWeek; weekStart = addDays(weekStart, 7)) {
    const summary = summarizeWeek(weekStart, entries, settings, historyByWeek.get(weekStart) ?? null);
    const previous = weeks[weeks.length - 1];
    if (previous && previous.avgWeight !== null && summary.avgWeight !== null) {
      summary.delta = summary.avgWeight - previous.avgWeight;
    }
    weeks.push(summary);
  }
  return weeks;
}

// ---------------------------------------------------------------------------
// Current week nutrition
// ---------------------------------------------------------------------------

export type CurrentWeekNutrition = {
  kcalEaten: number;
  kcalDays: number;
  weeklyTarget: number;
  /** sum(kcal) − target × days logged. */
  gap: number;
  /** Calories still to eat to reach target × 7 by Sunday. */
  remainingKcal: number;
  /** Days from today to Sunday that have no kcal logged yet. */
  remainingDays: number;
  /** remainingKcal / remainingDays, null when no day is left. */
  perDayNeeded: number | null;
};

export function currentWeekNutrition(
  entries: DailyEntry[],
  settings: Settings,
  today: string,
): CurrentWeekNutrition {
  const weekStart = weekStartOf(today);
  const weekEnd = addDays(weekStart, 6);
  const weekEntries = entriesOfWeek(entries, weekStart);
  const loggedDates = new Set(weekEntries.filter((e) => e.kcal !== null).map((e) => e.date));
  const kcalEaten = presentValues(weekEntries, "kcal").reduce((sum, value) => sum + value, 0);
  const weeklyTarget = settings.target_kcal * 7;

  let remainingDays = 0;
  for (let day = today; day <= weekEnd; day = addDays(day, 1)) {
    if (!loggedDates.has(day)) remainingDays += 1;
  }
  const remainingKcal = weeklyTarget - kcalEaten;

  return {
    kcalEaten,
    kcalDays: loggedDates.size,
    weeklyTarget,
    gap: kcalEaten - settings.target_kcal * loggedDates.size,
    remainingKcal,
    remainingDays,
    perDayNeeded: remainingDays > 0 ? remainingKcal / remainingDays : null,
  };
}

/**
 * Consecutive days with a weight or kcal logged, ending today. A day still empty today
 * doesn't break the streak: it then ends yesterday.
 */
export function loggingStreak(entries: DailyEntry[], today: string): number {
  const logged = new Set(entries.filter((e) => e.weight_kg !== null || e.kcal !== null).map((e) => e.date));
  let streak = 0;
  for (let day = logged.has(today) ? today : addDays(today, -1); logged.has(day); day = addDays(day, -1)) {
    streak += 1;
  }
  return streak;
}

// ---------------------------------------------------------------------------
// Recommendation
// ---------------------------------------------------------------------------

export type RecommendationKind = "increase" | "eat-target" | "decrease" | "keep" | "not-enough-data";

export type Recommendation = {
  kind: RecommendationKind;
  message: string;
  /** Mean weekly gain over the last 3 tracked weeks, when available. */
  avgGain: number | null;
  /** Secondary explanation shown under the sentence. */
  note?: string;
};

const LOW_GAIN_KG = 0.1;
const HIGH_GAIN_KG = 0.3;
const WEEKS_FOR_TREND = 3;

/**
 * Only completed weeks (before the week containing `today`) are considered:
 * the current week is still moving and would make the advice flip-flop.
 */
export function recommend(weeks: WeekSummary[], settings: Settings, today: string): Recommendation {
  const currentWeek = weekStartOf(today);
  const completed = weeks.filter((week) => week.weekStart < currentWeek);

  // Rule 1: gaining too fast for 2 consecutive (calendar) weeks, both tracked.
  const lastTwo = completed.slice(-2);
  const tooFast =
    lastTwo.length === 2 &&
    daysBetween(lastTwo[0].weekStart, lastTwo[1].weekStart) === 7 &&
    lastTwo.every((week) => week.tracked && week.delta !== null && week.delta > HIGH_GAIN_KG);
  if (tooFast) {
    return { kind: "decrease", message: "Baisse de 100 kcal", avgGain: null };
  }

  // The remaining rules look at the last 3 tracked weeks that have a weight delta.
  const trend = completed.filter((week) => week.tracked && week.delta !== null).slice(-WEEKS_FOR_TREND);
  if (trend.length < WEEKS_FOR_TREND) {
    return {
      kind: "not-enough-data",
      message: "On garde la cible",
      avgGain: null,
      note: `Il faut ${WEEKS_FOR_TREND} semaines trackées pour ajuster (${trend.length}/${WEEKS_FOR_TREND}).`,
    };
  }

  const avgGain = mean(trend.map((week) => week.delta as number)) as number;
  if (avgGain < LOW_GAIN_KG) {
    // "Within tolerance" = not under-eating by more than the weekly tolerance on average.
    // Eating above target without gaining still means the target is too low.
    const avgGap = mean(trend.map((week) => week.gap as number)) as number;
    if (avgGap >= -settings.weekly_tolerance_kcal) {
      return { kind: "increase", message: "Ajoute 100 kcal à la cible", avgGain };
    }
    return {
      kind: "eat-target",
      message: "Le problème, c'est l'apport : mange ta cible avant de la monter",
      avgGain,
    };
  }

  return { kind: "keep", message: "On garde la cible", avgGain };
}

// ---------------------------------------------------------------------------
// Chart data
// ---------------------------------------------------------------------------

export type ChartRow = {
  /** Timestamp (ms, UTC midnight) of the week start, or of the pace anchor. */
  t: number;
  weight: number | null;
  /** [low, high] of the target pace band, null before TARGET_PACE_START. */
  band: [number, number] | null;
};

/**
 * Target pace band [low, high] at a date (+0.10 → +0.15 kg/week).
 * It starts on TARGET_PACE_START from the average of the week ending that day.
 */
export function targetBandAt(weeks: WeekSummary[], iso: string): [number, number] | null {
  const anchorWeight = weeks.find((week) => week.weekStart === weekStartOf(TARGET_PACE_START))?.avgWeight ?? null;
  if (anchorWeight === null || iso < TARGET_PACE_START) return null;
  const weeksElapsed = daysBetween(TARGET_PACE_START, iso) / 7;
  return [
    round(anchorWeight + TARGET_PACE_MIN_KG * weeksElapsed, 3),
    round(anchorWeight + TARGET_PACE_MAX_KG * weeksElapsed, 3),
  ];
}

/** Weekly average weight (plotted at each week start) + the target pace band. */
export function buildChartData(weeks: WeekSummary[]): ChartRow[] {
  const rows: ChartRow[] = weeks.map((week) => ({
    t: parseIsoDate(week.weekStart).getTime(),
    weight: week.avgWeight === null ? null : round(week.avgWeight, 2),
    band: targetBandAt(weeks, week.weekStart),
  }));

  const anchorBand = targetBandAt(weeks, TARGET_PACE_START);
  if (anchorBand !== null) {
    rows.push({ t: parseIsoDate(TARGET_PACE_START).getTime(), weight: null, band: anchorBand });
    rows.sort((a, b) => a.t - b.t);
  }
  return rows;
}

export function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
