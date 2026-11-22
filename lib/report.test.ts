import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { buildWeeks, type DailyEntry, type HistoryWeek, type Settings } from "./metrics";
import { buildWeeklyReport, defaultReportWeek } from "./report";

const settings: Settings = { target_kcal: 2400, protein_g: 105, fat_g: 80, carbs_g: 315, weekly_tolerance_kcal: 300 };

const history: HistoryWeek[] = [
  { week_start: "2026-08-24", avg_weight_kg: 53.86 },
  { week_start: "2026-11-02", avg_weight_kg: 54.53 },
  { week_start: "2026-11-09", avg_weight_kg: 54.34 },
];

function day(date: string, weight: number | null, kcal: number | null): DailyEntry {
  return { date, weight_kg: weight, kcal, protein_g: 100, fat_g: 80, carbs_g: 310, steps: 8000 };
}

describe("defaultReportWeek", () => {
  it("uses the current week on Sunday and the previous week otherwise", () => {
    expect(defaultReportWeek("2026-11-22")).toBe("2026-11-16"); // Sunday
    expect(defaultReportWeek("2026-11-23")).toBe("2026-11-16"); // Monday
    expect(defaultReportWeek("2026-11-21")).toBe("2026-11-09"); // Saturday
  });
});

describe("buildWeeklyReport", () => {
  const entries = [
    day("2026-11-16", 54.4, 2350),
    day("2026-11-17", 54.6, 2480),
    day("2026-11-18", null, 2290),
    day("2026-11-19", 54.5, 2410),
    day("2026-11-21", 54.7, null),
  ];
  const weeks = buildWeeks(entries, history, settings, "2026-11-23");
  const report = buildWeeklyReport({ weekStart: "2026-11-16", entries, weeks, settings });

  it("summarises the week", () => {
    expect(report).toContain("semaine du 16 novembre 2026 au 22 novembre 2026");
    expect(report).toContain("Poids moyen : 54,55 kg (4/7 pesées)");
    expect(report).toContain("Variation vs semaine précédente : +0,21 kg");
    expect(report).toContain("4/7 jours saisis");
    expect(report).toContain("Semaine trackée (≥ 4 jours de kcal) : oui");
    expect(report).toContain("Cibles actuelles : 2 400 kcal/j");
  });

  it("places the weight against the target pace band", () => {
    expect(report).toMatch(/Couloir cible à cette date : .* \((en dessous|dans|au-dessus) du couloir\)/);
  });

  it("has one row per day, with dashes for missing values", () => {
    const dayRows = report.split("\n").filter((line) => /^\| (lun|mar|mer|jeu|ven|sam|dim)\./.test(line));
    expect(dayRows).toHaveLength(7);
    expect(dayRows[4]).toContain("| — | — |"); // Friday: nothing logged
  });

  it("ends with the instructions for the assistant", () => {
    expect(report).toContain("Nouvelle cible : X kcal");
  });

  it("labels weeks that come from the imported history", () => {
    const historyReport = buildWeeklyReport({ weekStart: "2026-11-09", entries, weeks, settings });
    expect(historyReport).toContain("Poids moyen : 54,34 kg (moyenne de mon historique d'avant l'app)");
  });

  it("only uses weeks up to the reported one", () => {
    const later = [...entries, day(addDays("2026-11-23", 1), 60, 3000)];
    const allWeeks = buildWeeks(later, history, settings, "2026-11-25");
    const pastReport = buildWeeklyReport({ weekStart: "2026-11-16", entries: later, weeks: allWeeks, settings });
    expect(pastReport).not.toContain("2026-11-23");
  });
});
