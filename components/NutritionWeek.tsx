import { formatNumber, formatSigned } from "@/lib/format";
import type { CurrentWeekNutrition, Settings, WeekSummary } from "@/lib/metrics";
import { Section } from "./Section";

type Props = {
  nutrition: CurrentWeekNutrition;
  week: WeekSummary;
  settings: Settings;
};

export function NutritionWeek({ nutrition, week, settings }: Props) {
  const { kcalEaten, weeklyTarget, gap, remainingKcal, remainingDays, perDayNeeded, kcalDays } = nutrition;

  return (
    <Section title="Nutrition de la semaine">
      <p className="num flex items-baseline gap-2">
        <span className="text-5xl font-semibold tracking-tight">{formatNumber(kcalEaten)}</span>
        <span className="text-muted">/ {formatNumber(weeklyTarget)} kcal</span>
      </p>
      <p className="num mt-1 text-sm text-muted">
        {kcalDays}/7 jour{kcalDays > 1 ? "s" : ""} saisi{kcalDays > 1 ? "s" : ""}
      </p>

      <dl className="num mt-6 grid grid-cols-3 gap-4">
        <Stat label="Écart" value={kcalDays > 0 ? `${formatSigned(gap)}` : "—"} unit="kcal" />
        <Stat label="Reste" value={formatNumber(Math.max(remainingKcal, 0))} unit="kcal" />
        <Stat
          label={remainingDays > 0 ? `Par jour (${remainingDays} j)` : "Par jour"}
          value={perDayNeeded === null ? "—" : formatNumber(Math.max(perDayNeeded, 0))}
          unit="kcal"
        />
      </dl>

      <div className="mt-8 space-y-5">
        <MacroBar label="Protéines" value={week.avgProtein} target={settings.protein_g} />
        <MacroBar label="Lipides" value={week.avgFat} target={settings.fat_g} />
        <MacroBar label="Glucides" value={week.avgCarbs} target={settings.carbs_g} />
      </div>
      <p className="mt-3 text-xs text-faint">Moyennes par jour saisi</p>
    </Section>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-xl font-medium">
        {value}
        <span className="ml-1 text-xs font-normal text-muted">{unit}</span>
      </dd>
    </div>
  );
}

function MacroBar({ label, value, target }: { label: string; value: number | null; target: number }) {
  const ratio = value === null || target <= 0 ? 0 : value / target;
  return (
    <div>
      <div className="num mb-2 flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span>
          <span className="font-medium">{formatNumber(value)}</span>
          <span className="text-muted"> / {formatNumber(target)} g</span>
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={value ?? 0}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
      </div>
    </div>
  );
}
