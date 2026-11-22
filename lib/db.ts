import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { demoStore, demoUpsert } from "./demo-store";
import type { EntryPatch } from "./entry-input";
import type { DailyEntry, HistoryWeek, Settings } from "./metrics";

export const DEFAULT_SETTINGS: Settings = {
  target_kcal: 2400,
  protein_g: 105,
  fat_g: 80,
  carbs_g: 315,
  weekly_tolerance_kcal: 300,
};

let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY");
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

// Development without Supabase: fall back to an in-memory demo store.
const useDemo = !process.env.SUPABASE_URL && process.env.NODE_ENV !== "production";

// Postgres numerics may come back as strings; normalise them.
const num = (value: unknown): number | null => (value === null || value === undefined ? null : Number(value));

export async function getEntries(): Promise<DailyEntry[]> {
  if (useDemo) return [...demoStore().entries.values()].sort((a, b) => a.date.localeCompare(b.date));
  const { data, error } = await db().from("daily_entries").select("*").order("date");
  if (error) throw error;
  return data.map((row) => ({
    date: row.date,
    weight_kg: num(row.weight_kg),
    kcal: num(row.kcal),
    protein_g: num(row.protein_g),
    fat_g: num(row.fat_g),
    carbs_g: num(row.carbs_g),
    steps: num(row.steps),
  }));
}

export async function getHistory(): Promise<HistoryWeek[]> {
  if (useDemo) return demoStore().history;
  const { data, error } = await db().from("weekly_history").select("*").order("week_start");
  if (error) throw error;
  return data.map((row) => ({ week_start: row.week_start, avg_weight_kg: Number(row.avg_weight_kg) }));
}

export async function getSettings(): Promise<Settings> {
  if (useDemo) return demoStore().settings;
  const { data, error } = await db().from("settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  if (!data) return DEFAULT_SETTINGS;
  return {
    target_kcal: Number(data.target_kcal),
    protein_g: Number(data.protein_g),
    fat_g: Number(data.fat_g),
    carbs_g: Number(data.carbs_g),
    weekly_tolerance_kcal: Number(data.weekly_tolerance_kcal),
  };
}

/**
 * Inserts or updates the row for `patch.date`. Only the columns present in the patch
 * are written: PostgREST's upsert (merge-duplicates) leaves the other columns untouched.
 */
export async function upsertEntry(patch: EntryPatch): Promise<void> {
  if (useDemo) return demoUpsert(patch);
  const { error } = await db()
    .from("daily_entries")
    .upsert({ ...patch, updated_at: new Date().toISOString() }, { onConflict: "date" });
  if (error) throw error;
}

export async function saveSettings(settings: Settings): Promise<void> {
  if (useDemo) {
    demoStore().settings = settings;
    return;
  }
  const { error } = await db().from("settings").upsert({ id: 1, ...settings });
  if (error) throw error;
}
