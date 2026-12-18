import { formatNumber, formatShortDate, formatSigned } from "@/lib/format";
import type { WeekSummary } from "@/lib/metrics";
import { Section } from "./Section";

type Props = { weeks: WeekSummary[]; currentWeekStart: string };

export function RecentWeeks({ weeks, currentWeekStart }: Props) {
  return (
    <Section title="4 dernières semaines">
      <table className="num w-full text-sm">
        <thead>
          <tr className="label text-left">
            <th className="pb-3 font-medium">Sem.</th>
            <th className="pb-3 text-right font-medium">Poids</th>
            <th className="pb-3 text-right font-medium">Δ</th>
            <th className="pb-3 text-right font-medium">kcal/j</th>
            <th className="pb-3 text-right font-medium">Écart</th>
            <th className="pb-3 text-right font-medium">Suivi</th>
          </tr>
        </thead>
        <tbody>
          {[...weeks].reverse().map((week) => {
            const isCurrent = week.weekStart === currentWeekStart;
            return (
              <tr key={week.weekStart} className="border-t border-line">
                <td className="py-3">{formatShortDate(week.weekStart)}</td>
                <td className="py-3 text-right font-bold">{formatNumber(week.avgWeight, 2)}</td>
                <td className="py-3 text-right">{formatSigned(week.delta, 2)}</td>
                <td className="py-3 text-right">{formatNumber(week.avgKcal)}</td>
                <td className="py-3 text-right">{formatSigned(week.gap)}</td>
                <td className={`py-3 text-right ${week.tracked ? "" : "text-muted"}`}>
                  {isCurrent ? "En cours" : week.tracked ? "Oui" : "Non"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-faint">Une semaine avec moins de 4 jours de kcal saisis n’est pas trackée.</p>
    </Section>
  );
}
