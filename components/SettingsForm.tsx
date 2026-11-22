"use client";

import { useActionState } from "react";
import { updateSettings, type FormState } from "@/app/actions";
import type { Settings } from "@/lib/metrics";
import { SubmitRow } from "./SubmitRow";

const FIELDS: { name: keyof Settings; label: string; unit: string }[] = [
  { name: "target_kcal", label: "Cible calories", unit: "kcal/j" },
  { name: "weekly_tolerance_kcal", label: "Tolérance", unit: "kcal/sem" },
  { name: "protein_g", label: "Protéines", unit: "g/j" },
  { name: "fat_g", label: "Lipides", unit: "g/j" },
  { name: "carbs_g", label: "Glucides", unit: "g/j" },
];

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateSettings, { status: "idle" });

  return (
    // key: remount with fresh defaults after the settings change.
    <form key={JSON.stringify(settings)} action={action} className="space-y-6">
      <div className="grid grid-cols-2 gap-x-6 gap-y-5">
        {FIELDS.map((field) => (
          <label key={field.name} className="block">
            <span className="text-xs text-muted">
              {field.label} <span className="text-faint">({field.unit})</span>
            </span>
            <input
              name={field.name}
              inputMode="numeric"
              required
              defaultValue={settings[field.name]}
              className="field"
            />
          </label>
        ))}
      </div>
      <SubmitRow label="Enregistrer les réglages" pending={pending} state={state} />
    </form>
  );
}
