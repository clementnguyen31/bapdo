import { cookies } from "next/headers";
import { SESSION_COOKIE, isValidIngestToken, isValidSessionToken } from "@/lib/auth";
import { isValidIsoDate, weekStartOf } from "@/lib/dates";
import { loadDashboardData } from "@/lib/load";
import { buildWeeklyReport, defaultReportWeek } from "@/lib/report";

// GET /api/export?week=YYYY-MM-DD
// Returns the weekly report as Markdown text, ready to paste into an AI assistant.
// `week` can be any date of the week; by default: the current week on Sunday, else last week.
// Auth: Authorization: Bearer <INGEST_TOKEN> (iOS Shortcut) or the dashboard session cookie.
export async function GET(request: Request) {
  const hasToken = isValidIngestToken(request.headers.get("authorization"));
  const hasSession = await isValidSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!hasToken && !hasSession) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const weekParam = new URL(request.url).searchParams.get("week");
  if (weekParam !== null && !isValidIsoDate(weekParam)) {
    return Response.json({ error: "week must be a valid YYYY-MM-DD date" }, { status: 400 });
  }

  const { entries, settings, today, weeks } = await loadDashboardData();
  const weekStart = weekParam ? weekStartOf(weekParam) : defaultReportWeek(today);
  if (!weeks.some((week) => week.weekStart === weekStart)) {
    return Response.json({ error: "no data for this week" }, { status: 404 });
  }

  const report = buildWeeklyReport({ weekStart, entries, weeks, settings });
  return new Response(report, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `inline; filename="bilan-${weekStart}.md"`,
      "Cache-Control": "no-store",
    },
  });
}
