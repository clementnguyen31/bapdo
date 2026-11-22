"use client";

import { useActionState, useState } from "react";
import { saveEntry, type FormState } from "@/app/actions";
import type { DailyEntry } from "@/lib/metrics";
import { SubmitRow } from "./SubmitRow";

const FIELDS = [
  { name: "weight_kg", label: "Poids", unit: "kg", decimal: true },
  { name: "kcal", label: "Calories", unit: "kcal", decimal: false },
  { name: "protein_g", label: "Protéines", unit: "g", decimal: true },
  { name: "fat_g", label: "Lipides", unit: "g", decimal: true },
  { name: "carbs_g", label: "Glucides", unit: "g", decimal: true },
  { name: "steps", label: "Pas", unit: "", decimal: false },
] as const;

type Props = { today: string; recentEntries: DailyEntry[] };

export function EntryForm({ today, recentEntries }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveEntry, { status: "idle" });
  const [date, setDate] = useState(today);
  const existing = recentEntries.find((entry) => entry.date === date);

  return (
    <form action={action} className="space-y-6">
      <label className="block">
        <span className="text-xs text-muted">Date</span>
        <input
          type="date"
          name="date"
          required
          max={today}
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="field"
        />
      </label>

      <div className="grid grid-cols-2 gap-x-6 gap-y-5">
        {FIELDS.map((field) => {
          const current = existing?.[field.name];
          return (
            <label key={field.name} className="block">
              <span className="text-xs text-muted">
                {field.label}
                {field.unit && <span className="text-faint"> ({field.unit})</span>}
              </span>
              <input
                name={field.name}
                inputMode={field.decimal ? "decimal" : "numeric"}
                autoComplete="off"
                placeholder={current != null ? String(current).replace(".", ",") : "—"}
                className="field"
              />
            </label>
          );
        })}
      </div>
      <p className="text-xs text-faint">Les champs vides ne modifient pas les valeurs déjà enregistrées.</p>

      <SubmitRow label="Enregistrer" pending={pending} state={state} />
    </form>
  );
}
