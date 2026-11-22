// Weekly report in Markdown, meant to be pasted into an AI assistant
// so it can analyse the week and propose a calorie adjustment.

import { addDays, parseIsoDate, weekStartOf } from "./dates";
import { formatNumber, formatSigned } from "./format";
import {
  TARGET_PACE_MAX_KG,
  TARGET_PACE_MIN_KG,
  recommend,
  targetBandAt,
  type DailyEntry,
  type Settings,
  type WeekSummary,
} from "./metrics";

const TREND_WEEKS = 6;

/**
 * The week a report is about by default: the current week on Sunday (it's complete
 * once the evening sync has run), otherwise the last completed week.
 */
export function defaultReportWeek(today: string): string {
  const isSunday = parseIsoDate(today).getUTCDay() === 0;
  return isSunday ? weekStartOf(today) : addDays(weekStartOf(today), -7);
}

const longDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" });

const kg = (value: number | null) => (value === null ? "—" : `${formatNumber(value, 2)} kg`);
const cell = (value: number | null, decimals = 0) => formatNumber(value, decimals);

type ReportInput = {
  weekStart: string;
  entries: DailyEntry[];
  /** All weeks from buildWeeks (oldest first). */
  weeks: WeekSummary[];
  settings: Settings;
};

export function buildWeeklyReport({ weekStart, entries, weeks, settings }: ReportInput): string {
  const weekEnd = addDays(weekStart, 6);
  const weeksSoFar = weeks.filter((week) => week.weekStart <= weekStart);
  const week = weeksSoFar.find((w) => w.weekStart === weekStart);
  if (!week) throw new Error(`No data for week ${weekStart}`);

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    return entries.find((entry) => entry.date === date) ?? null;
  });
  const steps = days.map((day) => day?.steps ?? null).filter((value): value is number => value !== null);
  const avgSteps = steps.length > 0 ? steps.reduce((a, b) => a + b, 0) / steps.length : null;

  const band = targetBandAt(weeks, weekStart);
  // Recommendation as it stood at the end of that week.
  const recommendation = recommend(weeksSoFar, settings, addDays(weekStart, 7));

  const lines: string[] = [];
  const push = (...text: string[]) => lines.push(...text);

  push(
    `# Bilan Bapdo (lean bulk) — semaine du ${longDate.format(parseIsoDate(weekStart))} au ${longDate.format(parseIsoDate(weekEnd))}`,
    "",
    `Objectif : prise de masse sèche, rythme cible ${formatSigned(TARGET_PACE_MIN_KG, 2)} à ${formatSigned(TARGET_PACE_MAX_KG, 2)} kg par semaine.`,
    `Cibles actuelles : ${cell(settings.target_kcal)} kcal/j · protéines ${cell(settings.protein_g)} g · lipides ${cell(settings.fat_g)} g · glucides ${cell(settings.carbs_g)} g · tolérance ${cell(settings.weekly_tolerance_kcal)} kcal/semaine.`,
    "",
    "## Résumé",
    "",
    `- Poids moyen : ${kg(week.avgWeight)} (${week.weighIns === null ? "moyenne de mon historique d'avant l'app" : `${week.weighIns}/7 pesées`})`,
    `- Variation vs semaine précédente : ${week.delta === null ? "—" : `${formatSigned(week.delta, 2)} kg`}`,
  );
  if (band && week.avgWeight !== null) {
    const position =
      week.avgWeight < band[0] ? "en dessous du couloir" : week.avgWeight > band[1] ? "au-dessus du couloir" : "dans le couloir";
    push(`- Couloir cible à cette date : ${formatNumber(band[0], 2)} – ${formatNumber(band[1], 2)} kg (${position})`);
  }
  push(
    `- Calories : ${cell(week.kcalTotal)} kcal sur ${week.kcalDays}/7 jours saisis (moyenne ${cell(week.avgKcal)} kcal/j)`,
    `- Écart vs cible sur les jours saisis : ${week.gap === null ? "—" : `${formatSigned(week.gap)} kcal`}`,
    `- Macros moyennes : protéines ${cell(week.avgProtein)} g · lipides ${cell(week.avgFat)} g · glucides ${cell(week.avgCarbs)} g`,
    `- Pas moyens : ${cell(avgSteps)}`,
    `- Semaine trackée (≥ 4 jours de kcal) : ${week.tracked ? "oui" : "non"}`,
    `- Recommandation automatique du dashboard : ${recommendation.message}${recommendation.note ? ` — ${recommendation.note}` : ""}`,
    "",
    "## Détail par jour",
    "",
    "| Jour | Poids (kg) | kcal | Protéines (g) | Lipides (g) | Glucides (g) | Pas |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...days.map((day, i) => {
      const label = weekday.format(parseIsoDate(addDays(weekStart, i)));
      return `| ${label} | ${cell(day?.weight_kg ?? null, 2)} | ${cell(day?.kcal ?? null)} | ${cell(day?.protein_g ?? null)} | ${cell(day?.fat_g ?? null)} | ${cell(day?.carbs_g ?? null)} | ${cell(day?.steps ?? null)} |`;
    }),
    "",
    `## Tendance (${TREND_WEEKS} dernières semaines)`,
    "",
    "| Semaine du | Poids moyen (kg) | Variation (kg) | kcal/j | Écart (kcal) | Trackée |",
    "| --- | ---: | ---: | ---: | ---: | --- |",
    ...weeksSoFar
      .slice(-TREND_WEEKS)
      .map(
        (w) =>
          `| ${w.weekStart} | ${cell(w.avgWeight, 2)} | ${formatSigned(w.delta, 2)} | ${cell(w.avgKcal)} | ${formatSigned(w.gap)} | ${w.tracked ? "oui" : "non"} |`,
      ),
    "",
    "Les semaines sans kcal viennent de mon historique d'avant l'app (poids moyen seulement).",
    "",
    "## Ce que j'attends de toi",
    "",
    "1. Analyse ma semaine et la tendance par rapport au rythme cible, en tenant compte des jours non saisis et des fluctuations normales du poids.",
    "2. Dis-moi si je dois garder, monter ou baisser ma cible calorique (par pas de 100 kcal), et pourquoi.",
    "3. Si tu changes la cible, propose la nouvelle répartition protéines / lipides / glucides en grammes.",
    "4. Termine par une ligne au format : `Nouvelle cible : X kcal · P X g · L X g · G X g`.",
  );

  return lines.join("\n");
}
