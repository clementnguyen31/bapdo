"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import type { ChartRow } from "@/lib/metrics";

const dayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const monthOnly = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
const kg = (value: number) => value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function WeightChart({ data }: { data: ChartRow[] }) {
  const values = data.flatMap((row) => [row.weight, ...(row.band ?? [])]).filter((v): v is number => v !== null);
  // Y axis on clean 0.5 kg steps.
  const min = Math.floor((Math.min(...values) - 0.05) * 2) / 2;
  const max = Math.ceil((Math.max(...values) + 0.05) * 2) / 2;
  const yTicks = Array.from({ length: Math.round((max - min) * 2) + 1 }, (_, i) => min + i * 0.5);
  const lastIndex = data.findLastIndex((row) => row.weight !== null);
  const xTicks = monthStarts(data[0]?.t ?? 0, data[data.length - 1]?.t ?? 0);

  return (
    <div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" strokeWidth={1} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              ticks={xTicks}
              tickFormatter={(t: number) => monthOnly.format(new Date(t))}
              tick={{ fill: "var(--faint)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              domain={[min, max]}
              tickFormatter={(v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}
              tick={{ fill: "var(--faint)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={36}
              ticks={yTicks}
            />
            <Tooltip content={ChartTooltip} cursor={{ stroke: "var(--faint)", strokeWidth: 1 }} />
            <Area
              dataKey="band"
              type="linear"
              stroke="var(--accent)"
              strokeWidth={1}
              strokeDasharray="4 4"
              strokeOpacity={0.7}
              fill="var(--accent)"
              fillOpacity={0.08}
              connectNulls
              isAnimationActive={false}
              activeDot={false}
            />
            <Line
              dataKey="weight"
              type="linear"
              stroke="var(--accent)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) =>
                cx == null || cy == null ? (
                  <g key={index} />
                ) : (
                  // The latest average is the green dot, as on Maru's curves.
                  <circle
                    key={index}
                    cx={cx}
                    cy={cy}
                    r={index === lastIndex ? 6 : 3}
                    fill={index === lastIndex ? "var(--success)" : "var(--accent)"}
                    stroke="var(--surface)"
                    strokeWidth={2}
                  />
                )
              }
              activeDot={{ r: 5, fill: "var(--accent)", stroke: "var(--surface)", strokeWidth: 2 }}
              connectNulls
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-2">
          <svg width="16" height="8" aria-hidden>
            <line x1="0" y1="4" x2="16" y2="4" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Moyenne hebdo
        </span>
        <span className="flex items-center gap-2">
          <svg width="16" height="8" aria-hidden>
            <line x1="0" y1="4" x2="16" y2="4" stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 3" />
          </svg>
          Rythme cible +0,10 à +0,15 kg/sem
        </span>
      </div>
    </div>
  );
}

/** First day of each month between two timestamps (UTC). */
function monthStarts(from: number, to: number): number[] {
  const start = new Date(from);
  const ticks: number[] = [];
  // Date.UTC rolls month 12 over to January of the next year.
  for (let month = start.getUTCMonth() + 1; ; month++) {
    const t = Date.UTC(start.getUTCFullYear(), month, 1);
    if (t > to) return ticks;
    ticks.push(t);
  }
}

function ChartTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as ChartRow;
  return (
    <div className="num rounded-xl bg-ink px-3 py-2 text-xs text-bg">
      <p className="opacity-70">Semaine du {dayMonth.format(new Date(row.t))}</p>
      {row.weight !== null && <p className="mt-0.5 text-sm font-medium">{kg(row.weight)} kg</p>}
      {row.band && (
        <p className="mt-0.5 opacity-70">
          Cible {kg(row.band[0])} – {kg(row.band[1])}
        </p>
      )}
    </div>
  );
}
