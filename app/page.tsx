import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { logout } from "./actions";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth";
import { missingEnvVars } from "@/lib/config";
import { weekStartOf } from "@/lib/dates";
import { formatDayMonth, formatShortDay } from "@/lib/format";
import { loadDashboardData } from "@/lib/load";
import { buildChartData, currentWeekNutrition, loggingStreak, recommend } from "@/lib/metrics";
import { buildWeeklyReport, defaultReportWeek } from "@/lib/report";
import { BrandHeader } from "@/components/Brand";
import { DayLog } from "@/components/DayLog";
import { NutritionWeek } from "@/components/NutritionWeek";
import { RecentWeeks } from "@/components/RecentWeeks";
import { RecommendationCard } from "@/components/RecommendationCard";
import { FoldedSection, Section } from "@/components/Section";
import { SetupError } from "@/components/SetupError";
import { SettingsForm } from "@/components/SettingsForm";
import { WeeklyExport } from "@/components/WeeklyExport";
import { WeekTiles } from "@/components/WeekTiles";
import { WeightChart } from "@/components/WeightChart";

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md space-y-3 px-4 pb-16 pt-[env(safe-area-inset-top)]">
      <Suspense fallback={<p className="label pt-10 text-center">Chargement…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  // Request-time read: the dashboard is never prerendered.
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await isValidSessionToken(token))) redirect("/login");

  const missingVars = missingEnvVars();
  if (missingVars.length > 0) return <SetupError missingVars={missingVars} />;

  let data: Awaited<ReturnType<typeof loadDashboardData>>;
  try {
    data = await loadDashboardData();
  } catch (error) {
    console.error("dashboard data failed", error);
    return <SetupError databaseError={describeError(error)} />;
  }
  const { entries, settings, today, weeks } = data;
  const currentWeekStart = weekStartOf(today);
  const currentWeek = weeks[weeks.length - 1];
  const nutrition = currentWeekNutrition(entries, settings, today);
  const recommendation = recommend(weeks, settings, today);
  const chartData = buildChartData(weeks);
  const lastAverage = weeks.findLast((week) => week.avgWeight !== null);

  // Weekly reports for the AI, most recent week first.
  const reports = weeks
    .slice(-4)
    .reverse()
    .map((week) => ({
      weekStart: week.weekStart,
      label: formatDayMonth(week.weekStart),
      text: buildWeeklyReport({ weekStart: week.weekStart, entries, weeks, settings }),
    }));
  const reportWeek = defaultReportWeek(today);
  const defaultWeek = reports.some((r) => r.weekStart === reportWeek) ? reportWeek : reports[0].weekStart;

  return (
    <>
      <BrandHeader date={formatShortDay(today)} />
      <DayLog
        today={today}
        entries={entries}
        targetKcal={settings.target_kcal}
        streak={loggingStreak(entries, today)}
        fallbackWeight={lastAverage?.avgWeight ?? 60}
      />
      <WeekTiles week={currentWeek} nutrition={nutrition} />
      <NutritionWeek nutrition={nutrition} week={currentWeek} settings={settings} />
      <Section title="Poids moyen par semaine">
        <WeightChart data={chartData} />
      </Section>
      <RecommendationCard recommendation={recommendation} />
      <RecentWeeks weeks={weeks.slice(-4)} currentWeekStart={currentWeekStart} />
      <FoldedSection title="Bilan hebdo pour l’IA">
        <WeeklyExport reports={reports} defaultWeek={defaultWeek} />
      </FoldedSection>
      <FoldedSection title="Réglages">
        <SettingsForm settings={settings} />
      </FoldedSection>
      <form action={logout} className="pt-2 text-center">
        <button type="submit" className="press min-h-11 px-4 text-sm font-semibold text-muted">
          Se déconnecter
        </button>
      </form>
    </>
  );
}

/** Supabase errors are plain objects with a `message`, not Error instances. */
function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) return String(error.message);
  return String(error);
}
