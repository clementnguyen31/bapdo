import { formatDayMonth, formatNumber, formatSigned } from "@/lib/format";
import type { WeekSummary } from "@/lib/metrics";

export function WeightHero({ week }: { week: WeekSummary }) {
  const weighIns = week.weighIns ?? 0;

  return (
    <section className="pt-10 pb-8">
      <p className="text-sm text-muted">Semaine du {formatDayMonth(week.weekStart)}</p>

      <p className="num mt-3 flex items-baseline gap-2">
        <span className="text-[5.5rem] font-semibold leading-none tracking-tight">
          {formatNumber(week.avgWeight, 2)}
        </span>
        <span className="text-2xl font-medium text-muted">kg</span>
      </p>

      <p className="num mt-4 text-lg">
        {week.delta === null ? (
          <span className="text-muted">Pas de comparaison avec la semaine dernière</span>
        ) : (
          <>
            <span className="font-medium">{formatSigned(week.delta, 2)} kg</span>
            <span className="text-muted"> vs semaine dernière</span>
          </>
        )}
      </p>
      <p className="num mt-1 text-sm text-muted">
        {weighIns}/7 pesée{weighIns > 1 ? "s" : ""}
      </p>
    </section>
  );
}
