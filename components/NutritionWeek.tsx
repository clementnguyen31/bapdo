import { formatNumber, formatSigned } from "@/lib/format";
import type { CurrentWeekNutrition, Settings, WeekSummary } from "@/lib/metrics";
import { Section } from "./Section";

type Props = {
  nutrition: CurrentWeekNutrition;
  week: WeekSummary;
  settings: Settings;
};

export function NutritionWeek({ nutrition, week, settings }: Props) {
  const { gap, remainingKcal, remainingDays, perDayNeeded, kcalDays } = nutrition;

  return (
    <Section title="Nutrition de la semaine">
      <dl className="num grid grid-cols-3 gap-3">
        <Stat label="Écart" value={kcalDays > 0 ? `${formatSigned(gap)}` : "—"} unit="kcal" />
        <Stat label="Reste" value={formatNumber(Math.max(remainingKcal, 0))} unit="kcal" />
        <Stat
          label={remainingDays > 0 ? `Par jour ×${remainingDays}` : "Par jour"}
          value={perDayNeeded === null ? "—" : formatNumber(Math.max(perDayNeeded, 0))}
          unit="kcal"
        />
      </dl>

      <div className="mt-6 space-y-4">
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
      <dt className="label">{label}</dt>
      <dd className="figure mt-1 text-xl">
        {value}
        <span className="ml-1 font-sans text-xs font-normal tracking-normal text-muted">{unit}</span>
      </dd>
    </div>
  );
}

function MacroBar({ label, value, target }: { label: string; value: number | null; target: number }) {
  const ratio = value === null || target <= 0 ? 0 : value / target;
  return (
    <div>
      <div className="num mb-2 flex items-baseline justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span>
          <span className="font-bold">{formatNumber(value)}</span>
          <span className="text-muted"> / {formatNumber(target)} g</span>
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-elevated"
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
