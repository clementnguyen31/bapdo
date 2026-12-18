import { describe, expect, it } from "vitest";
import { addDays, weekStartOf } from "./dates";
import {
  buildChartData,
  buildWeeks,
  currentWeekNutrition,
  loggingStreak,
  recommend,
  summarizeWeek,
  type DailyEntry,
  type HistoryWeek,
  type Settings,
} from "./metrics";

const settings: Settings = {
  target_kcal: 2400,
  protein_g: 105,
  fat_g: 80,
  carbs_g: 315,
  weekly_tolerance_kcal: 300,
};

function entry(date: string, values: Partial<DailyEntry> = {}): DailyEntry {
  return {
    date,
    weight_kg: null,
    kcal: null,
    protein_g: null,
    fat_g: null,
    carbs_g: null,
    steps: null,
    ...values,
  };
}

/** A full week of entries starting on `monday`, with a constant weight and kcal. */
function week(monday: string, weight: number, kcal: number | null, days = 7): DailyEntry[] {
  return Array.from({ length: days }, (_, i) => entry(addDays(monday, i), { weight_kg: weight, kcal }));
}

describe("weekStartOf", () => {
  it("returns the Monday of the week", () => {
    expect(weekStartOf("2026-11-16")).toBe("2026-11-16"); // Monday
    expect(weekStartOf("2026-11-19")).toBe("2026-11-16"); // Thursday
    expect(weekStartOf("2026-11-22")).toBe("2026-11-16"); // Sunday
    expect(weekStartOf("2026-11-23")).toBe("2026-11-23"); // next Monday
  });

  it("is not affected by the DST change (25 Oct 2026)", () => {
    expect(weekStartOf("2026-10-25")).toBe("2026-10-19");
    expect(weekStartOf("2026-10-26")).toBe("2026-10-26");
  });
});

describe("summarizeWeek", () => {
  it("averages available weigh-ins only and counts them", () => {
    const entries = [
      entry("2026-11-16", { weight_kg: 54.0 }),
      entry("2026-11-17", { weight_kg: 54.4 }),
      entry("2026-11-19", { weight_kg: 54.2 }),
      entry("2026-11-23", { weight_kg: 60 }), // next week, ignored
    ];
    const summary = summarizeWeek("2026-11-16", entries, settings);
    expect(summary.avgWeight).toBeCloseTo(54.2);
    expect(summary.weighIns).toBe(3);
  });

  it("computes the calorie gap against the days logged", () => {
    const entries = [
      entry("2026-11-16", { kcal: 2300 }),
      entry("2026-11-17", { kcal: 2500 }),
      entry("2026-11-18", { kcal: 2000 }),
      entry("2026-11-19", { weight_kg: 54 }), // no kcal: not a logged day
    ];
    const summary = summarizeWeek("2026-11-16", entries, settings);
    expect(summary.kcalDays).toBe(3);
    expect(summary.kcalTotal).toBe(6800);
    expect(summary.gap).toBe(6800 - 2400 * 3);
    expect(summary.avgKcal).toBeCloseTo(6800 / 3);
  });

  it("marks weeks with fewer than 4 kcal days as not tracked", () => {
    expect(summarizeWeek("2026-11-16", week("2026-11-16", 54, 2400, 3), settings).tracked).toBe(false);
    expect(summarizeWeek("2026-11-16", week("2026-11-16", 54, 2400, 4), settings).tracked).toBe(true);
  });

  it("averages macros over the logged days", () => {
    const entries = [
      entry("2026-11-16", { kcal: 2400, protein_g: 100, fat_g: 70, carbs_g: 300 }),
      entry("2026-11-17", { kcal: 2400, protein_g: 110, fat_g: 90, carbs_g: 330 }),
    ];
    const summary = summarizeWeek("2026-11-16", entries, settings);
    expect(summary.avgProtein).toBe(105);
    expect(summary.avgFat).toBe(80);
    expect(summary.avgCarbs).toBe(315);
  });

  it("falls back to the history weight when there is no weigh-in", () => {
    const summary = summarizeWeek("2026-11-09", [], settings, 54.34);
    expect(summary.avgWeight).toBe(54.34);
    expect(summary.weighIns).toBeNull();
    expect(summary.gap).toBeNull();
  });
});

describe("buildWeeks", () => {
  const history: HistoryWeek[] = [
    { week_start: "2026-10-26", avg_weight_kg: 54.33 },
    { week_start: "2026-11-02", avg_weight_kg: 54.53 },
    { week_start: "2026-11-09", avg_weight_kg: 54.34 },
  ];

  it("merges history and daily entries into contiguous weeks with deltas", () => {
    const entries = week("2026-11-16", 54.5, 2400, 5);
    const weeks = buildWeeks(entries, history, settings, "2026-11-22");

    expect(weeks.map((w) => w.weekStart)).toEqual(["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16"]);
    expect(weeks[0].delta).toBeNull();
    expect(weeks[1].delta).toBeCloseTo(0.2);
    expect(weeks[2].delta).toBeCloseTo(-0.19);
    expect(weeks[3].avgWeight).toBeCloseTo(54.5);
    expect(weeks[3].delta).toBeCloseTo(0.16);
    expect(weeks[3].weighIns).toBe(5);
  });

  it("keeps a missing week in the series and leaves the next delta empty", () => {
    const gappy: HistoryWeek[] = [
      { week_start: "2026-09-28", avg_weight_kg: 54.41 },
      { week_start: "2026-10-12", avg_weight_kg: 54.25 },
    ];
    const weeks = buildWeeks([], gappy, settings, "2026-10-14");
    expect(weeks.map((w) => w.weekStart)).toEqual(["2026-09-28", "2026-10-05", "2026-10-12"]);
    expect(weeks[1].avgWeight).toBeNull();
    expect(weeks[2].delta).toBeNull();
  });

  it("prefers daily weigh-ins over history for the same week", () => {
    const weeks = buildWeeks(week("2026-11-09", 54.9, null, 2), history, settings, "2026-11-12");
    expect(weeks[weeks.length - 1].avgWeight).toBeCloseTo(54.9);
    expect(weeks[weeks.length - 1].weighIns).toBe(2);
  });
});

describe("currentWeekNutrition", () => {
  it("computes remaining kcal and the daily amount for the days left", () => {
    // Thursday 19 Nov, Mon–Wed logged.
    const entries = [
      entry("2026-11-16", { kcal: 2200 }),
      entry("2026-11-17", { kcal: 2400 }),
      entry("2026-11-18", { kcal: 2300 }),
    ];
    const result = currentWeekNutrition(entries, settings, "2026-11-19");
    expect(result.kcalEaten).toBe(6900);
    expect(result.gap).toBe(6900 - 7200);
    expect(result.weeklyTarget).toBe(16800);
    expect(result.remainingKcal).toBe(9900);
    expect(result.remainingDays).toBe(4); // Thu, Fri, Sat, Sun
    expect(result.perDayNeeded).toBe(2475);
  });

  it("does not count today as remaining once it is logged", () => {
    const entries = [entry("2026-11-19", { kcal: 2400 })];
    const result = currentWeekNutrition(entries, settings, "2026-11-19");
    expect(result.remainingDays).toBe(3);
  });

  it("returns no daily amount when the week is over", () => {
    const entries = week("2026-11-16", 54, 2400);
    const result = currentWeekNutrition(entries, settings, "2026-11-22");
    expect(result.remainingDays).toBe(0);
    expect(result.perDayNeeded).toBeNull();
    expect(result.remainingKcal).toBe(0);
  });
});

describe("recommend", () => {
  // Four completed weeks starting 2026-10-19, "today" is in the week of 2026-11-16.
  const today = "2026-11-18";

  function weeksFromWeights(weights: number[], kcal: number | null = 2400, days = 7) {
    const mondays = ["2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09"].slice(-weights.length);
    const entries = mondays.flatMap((monday, i) => week(monday, weights[i], kcal, days));
    return buildWeeks(entries, [], settings, today);
  }

  it("suggests adding 100 kcal when gain is slow and intake is on target", () => {
    const weeks = weeksFromWeights([54.0, 54.05, 54.1, 54.15]);
    const result = recommend(weeks, settings, today);
    expect(result.kind).toBe("increase");
    expect(result.message).toBe("Ajoute 100 kcal à la cible");
    expect(result.avgGain).toBeCloseTo(0.05);
  });

  it("blames intake when gain is slow and the gap exceeds the tolerance", () => {
    // 2300 kcal/day → gap of −700 per week, beyond the 300 tolerance.
    const weeks = weeksFromWeights([54.0, 54.05, 54.1, 54.15], 2300);
    expect(recommend(weeks, settings, today).kind).toBe("eat-target");
  });

  it("treats a gap just inside the tolerance as on target", () => {
    // 6 days at 2350 + 1 day at 2400 → gap of −300 per week.
    const mondays = ["2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09"];
    const weights = [54.0, 54.05, 54.1, 54.15];
    const entries = mondays.flatMap((monday, i) =>
      Array.from({ length: 7 }, (_, d) =>
        entry(addDays(monday, d), { weight_kg: weights[i], kcal: d === 0 ? 2400 : 2350 }),
      ),
    );
    const weeks = buildWeeks(entries, [], settings, today);
    expect(recommend(weeks, settings, today).kind).toBe("increase");
  });

  it("suggests lowering by 100 kcal after 2 consecutive weeks above +0.30 kg", () => {
    const weeks = weeksFromWeights([54.0, 54.1, 54.45, 54.8]);
    const result = recommend(weeks, settings, today);
    expect(result.kind).toBe("decrease");
    expect(result.message).toBe("Baisse de 100 kcal");
  });

  it("keeps the target after a single fast week", () => {
    const weeks = weeksFromWeights([54.0, 54.1, 54.2, 54.55]);
    expect(recommend(weeks, settings, today).kind).toBe("keep");
  });

  it("keeps the target when on pace", () => {
    const weeks = weeksFromWeights([54.0, 54.12, 54.25, 54.37]);
    const result = recommend(weeks, settings, today);
    expect(result.kind).toBe("keep");
    expect(result.message).toBe("On garde la cible");
  });

  it("ignores weeks with fewer than 4 kcal days", () => {
    // Only 3 days logged per week: nothing is tracked.
    const weeks = weeksFromWeights([54.0, 54.0, 54.0, 54.0], 2400, 3);
    expect(recommend(weeks, settings, today).kind).toBe("not-enough-data");
  });

  it("ignores history weeks (no kcal) and the current week", () => {
    const history: HistoryWeek[] = [
      { week_start: "2026-10-26", avg_weight_kg: 54.0 },
      { week_start: "2026-11-02", avg_weight_kg: 54.0 },
      { week_start: "2026-11-09", avg_weight_kg: 54.0 },
    ];
    const current = week("2026-11-16", 54.0, 2400, 3);
    const weeks = buildWeeks(current, history, settings, today);
    const result = recommend(weeks, settings, today);
    expect(result.kind).toBe("not-enough-data");
    expect(result.message).toBe("On garde la cible");
    expect(result.note).toContain("(0/3)");
  });
});

describe("buildChartData", () => {
  it("starts the pace band on 2026-08-30 from the week ending that day", () => {
    const history: HistoryWeek[] = [
      { week_start: "2026-08-24", avg_weight_kg: 53.86 },
      { week_start: "2026-08-31", avg_weight_kg: 54.03 },
    ];
    const weeks = buildWeeks([], history, settings, "2026-09-07");
    const rows = buildChartData(weeks);

    expect(rows[0].band).toBeNull(); // 2026-08-24, before the anchor
    expect(rows[1].band).toEqual([53.86, 53.86]); // anchor 2026-08-30
    expect(rows[1].weight).toBeNull();
    // 2026-09-07 is 8 days after the anchor.
    expect(rows[3].band?.[0]).toBeCloseTo(53.86 + 0.1 * (8 / 7), 3);
    expect(rows[3].band?.[1]).toBeCloseTo(53.86 + 0.15 * (8 / 7), 3);
  });
});

describe("loggingStreak", () => {
  const days = (...dates: string[]) => dates.map((date) => entry(date, { kcal: 2400 }));

  it("counts consecutive logged days ending today", () => {
    expect(loggingStreak(days("2026-11-18", "2026-11-20", "2026-11-21", "2026-11-22"), "2026-11-22")).toBe(3);
  });

  it("is not broken by a day that is still empty today", () => {
    expect(loggingStreak(days("2026-11-20", "2026-11-21"), "2026-11-22")).toBe(2);
  });

  it("is 0 after a missed day, and ignores days with only steps", () => {
    expect(loggingStreak(days("2026-11-20"), "2026-11-22")).toBe(0);
    expect(loggingStreak([entry("2026-11-22", { steps: 8000 })], "2026-11-22")).toBe(0);
  });
});
