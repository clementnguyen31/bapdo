import "server-only";
import { todayInTimeZone } from "./dates";
import { getEntries, getHistory, getSettings } from "./db";
import { buildWeeks } from "./metrics";

/** Everything the dashboard and the weekly export need, computed for "today". */
export async function loadDashboardData() {
  const [entries, history, settings] = await Promise.all([getEntries(), getHistory(), getSettings()]);
  const today = todayInTimeZone(process.env.APP_TIMEZONE || "Europe/Paris");
  const weeks = buildWeeks(entries, history, settings, today);
  return { entries, settings, today, weeks };
}
