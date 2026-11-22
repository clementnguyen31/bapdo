import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { logout } from "./actions";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth";
import { missingEnvVars } from "@/lib/config";
import { addDays, weekStartOf } from "@/lib/dates";
import { formatDayMonth } from "@/lib/format";
import { loadDashboardData } from "@/lib/load";
import { buildChartData, currentWeekNutrition, recommend } from "@/lib/metrics";
import { buildWeeklyReport, defaultReportWeek } from "@/lib/report";
import { EntryForm } from "@/components/EntryForm";
import { NutritionWeek } from "@/components/NutritionWeek";
import { RecentWeeks } from "@/components/RecentWeeks";
import { RecommendationCard } from "@/components/RecommendationCard";
import { Section } from "@/components/Section";
import { SetupError } from "@/components/SetupError";
import { SettingsForm } from "@/components/SettingsForm";
import { WeeklyExport } from "@/components/WeeklyExport";
import { WeightChart } from "@/components/WeightChart";
import { WeightHero } from "@/components/WeightHero";

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16 pt-[env(safe-area-inset-top)]">
      <Suspense fallback={<p className="pt-10 text-muted">Chargement…</p>}>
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
  const recentEntries = entries.filter((entry) => entry.date >= addDays(today, -31));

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
      <WeightHero week={currentWeek} />
      <NutritionWeek nutrition={nutrition} week={currentWeek} settings={settings} />
      <Section title="Poids moyen par semaine">
        <WeightChart data={chartData} />
      </Section>
      <RecommendationCard recommendation={recommendation} />
      <RecentWeeks weeks={weeks.slice(-4)} currentWeekStart={currentWeekStart} />
      <Section title="Bilan hebdo pour l’IA">
        <WeeklyExport reports={reports} defaultWeek={defaultWeek} />
      </Section>
      <Section title="Saisie manuelle">
        <EntryForm today={today} recentEntries={recentEntries} />
      </Section>
      <Section title="Réglages">
        <SettingsForm settings={settings} />
      </Section>
      <form action={logout} className="pt-4">
        <button type="submit" className="text-sm text-muted underline underline-offset-4">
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
