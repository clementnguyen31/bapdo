import { formatNumber, formatSigned } from "@/lib/format";
import type { CurrentWeekNutrition, WeekSummary } from "@/lib/metrics";
import { Ring } from "./Ring";

/** The week at a glance: average weight and calories, in two tiles. */
export function WeekTiles({ week, nutrition }: { week: WeekSummary; nutrition: CurrentWeekNutrition }) {
  const weighIns = week.weighIns ?? 0;
  const { kcalEaten, kcalDays, weeklyTarget } = nutrition;

  return (
    <div className="grid grid-cols-2 gap-3">
      <section className="card flex flex-col !p-4">
        <h2 className="label">Poids moyen</h2>
        <p className="mt-3 flex items-baseline gap-1">
          <span className="figure text-[40px] leading-[44px]">{formatNumber(week.avgWeight, 2)}</span>
          <span className="label">kg</span>
        </p>
        <p className="num mt-1 text-sm text-muted">
          {week.delta === null ? "Pas de comparaison" : `${formatSigned(week.delta, 2)} kg vs sem. dern.`}
        </p>
        <p className="label mt-auto pt-3">
          {weighIns}/7 pesée{weighIns > 1 ? "s" : ""}
        </p>
      </section>

      <section className="card flex flex-col !p-4">
        <div className="flex items-start justify-between">
          <h2 className="label">Calories</h2>
          <Ring size={32} stroke={4} ratio={weeklyTarget > 0 ? kcalEaten / weeklyTarget : 0} />
        </div>
        <p className="figure mt-1 text-[28px] leading-8">{formatNumber(kcalEaten)}</p>
        <p className="num mt-1 text-sm text-muted">sur {formatNumber(weeklyTarget)} kcal</p>
        <p className="label mt-auto pt-3">
          {kcalDays}/7 jour{kcalDays > 1 ? "s" : ""}
        </p>
      </section>
    </div>
  );
}
