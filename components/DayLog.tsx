"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { saveEntry, type FormState } from "@/app/actions";
import { addDays, weekStartOf } from "@/lib/dates";
import { parseEntryInput, type EntryField } from "@/lib/entry-input";
import { formatDayMonth, formatLongDay, formatNumber, formatSigned, formatWeekday } from "@/lib/format";
import type { DailyEntry } from "@/lib/metrics";
import { Ring } from "./Ring";
import { Chevron } from "./Section";
import { WeightRuler, type WeightRulerHandle } from "./WeightRuler";

type Draft = Partial<Record<EntryField, string>>;
type Props = {
  today: string;
  entries: DailyEntry[];
  targetKcal: number;
  streak: number;
  /** Where the ruler starts when no day has a weigh-in yet. */
  fallbackWeight: number;
};

const EXTRA_FIELDS = [
  { name: "protein_g", label: "Protéines", unit: "g" },
  { name: "fat_g", label: "Lipides", unit: "g" },
  { name: "carbs_g", label: "Glucides", unit: "g" },
  { name: "steps", label: "Pas", unit: "" },
] as const;
const KCAL_STEPS = [-100, 100, 250, 500];

const toText = (value: number) => String(value).replace(".", ",");
const toValue = (text: string) => {
  const value = Number(text.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : null;
};

/** The daily gesture: pick a day, slide the weight, fill the calorie ring, save. */
export function DayLog({ today, entries, targetKcal, streak, fallbackWeight }: Props) {
  const [date, setDate] = useState(today);
  // Unsaved input per day, so that switching days loses nothing.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const ruler = useRef<WeightRulerHandle>(null);

  const entryByDate = new Map(entries.map((entry) => [entry.date, entry]));
  const saved = entryByDate.get(date);
  const draft = drafts[date] ?? {};

  function edit(changes: Draft) {
    setDrafts((all) => ({ ...all, [date]: { ...all[date], ...changes } }));
  }
  /** Forgets draft fields: those still holding the saved text, or all the ones listed. */
  function dropDraft(day: string, fields: EntryField[], onlyIfEqualTo?: Draft) {
    setDrafts((all) => {
      const next = { ...all[day] };
      for (const field of fields) {
        if (!onlyIfEqualTo || next[field] === onlyIfEqualTo[field]) delete next[field];
      }
      return { ...all, [day]: next };
    });
  }

  const [state, submit, pending] = useActionState<FormState & { date?: string }, { date: string; draft: Draft }>(
    async (previous, sent) => {
      const formData = new FormData();
      formData.set("date", sent.date);
      for (const [field, text] of Object.entries(sent.draft)) formData.set(field, text);
      let result: FormState;
      try {
        result = await saveEntry(previous, formData);
      } catch {
        result = { status: "error", message: "Connexion impossible, réessaie" };
      }
      if (result.status === "success") {
        // In a transition, so it lands together with the refreshed entries.
        startTransition(() => dropDraft(sent.date, Object.keys(sent.draft) as EntryField[], sent.draft));
      }
      return { ...result, date: sent.date };
    },
    { status: "idle" },
  );

  // ----- Weight: the last known one is suggested, but never saved until touched -----
  const lastWeighIn = entries.findLast((entry) => entry.date <= date && entry.weight_kg !== null);
  const suggestedWeight = saved?.weight_kg ?? lastWeighIn?.weight_kg ?? fallbackWeight;
  const weightText = draft.weight_kg ?? toText(suggestedWeight);
  const weightIsSet = draft.weight_kg !== undefined || saved?.weight_kg != null;

  function stepWeight(direction: 1 | -1) {
    const current = toValue(weightText) ?? suggestedWeight;
    const next = (Math.round(current * 10) + direction) / 10;
    edit({ weight_kg: toText(next) });
    ruler.current?.moveTo(next);
  }

  // ----- Calories -----
  const kcalText = draft.kcal ?? (saved?.kcal != null ? String(saved.kcal) : "");
  const kcal = toValue(kcalText) ?? 0;
  const kcalLeft = targetKcal - kcal;

  // ----- What would be saved -----
  const parsed = parseEntryInput({ date, ...draft });
  const changes = parsed.ok
    ? (Object.keys(parsed.patch) as (keyof typeof parsed.patch)[]).filter(
        (key) => key !== "date" && parsed.patch[key] !== saved?.[key],
      )
    : [];
  const canSave = parsed.ok && changes.length > 0;
  const summary = parsed.ok
    ? [
        changes.includes("weight_kg") && `${toText(parsed.patch.weight_kg!)} kg`,
        changes.includes("kcal") && `${formatNumber(parsed.patch.kcal!)} kcal`,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  /** An emptied field goes back to the saved value: the server ignores empty values. */
  function restoreIfEmpty(field: EntryField) {
    if (draft[field] !== undefined && toValue(draft[field]) === null) dropDraft(date, [field]);
  }

  function reset() {
    dropDraft(date, Object.keys(draft) as EntryField[]);
    ruler.current?.moveTo(suggestedWeight);
  }

  return (
    <form
      className="card space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave && !pending) startTransition(() => submit({ date, draft }));
      }}
    >
      <WeekStrip
        today={today}
        selected={date}
        onSelect={setDate}
        entryByDate={entryByDate}
        targetKcal={targetKcal}
      />

      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold first-letter:uppercase">
          {date === today ? "Aujourd’hui" : formatLongDay(date).replace(/ \S+$/, "") /* the month is in the strip above */}
        </h2>
        {streak > 1 && (
          <p className="label shrink-0 rounded-full bg-success-soft px-3 py-1 !text-success">{streak} jours de suite</p>
        )}
      </div>

      {/* ----- Weight ----- */}
      <div className="[container-type:inline-size]">
        <div className="flex items-center justify-between">
          <StepButton label="Retirer 100 grammes" onClick={() => stepWeight(-1)} path="M6 12h12" />
          <label className="relative">
            <span className="sr-only">Poids en kilos</span>
            <input
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              value={weightText}
              onFocus={(event) => event.target.select()}
              onChange={(event) => {
                edit({ weight_kg: event.target.value });
                const value = toValue(event.target.value);
                if (value !== null) ruler.current?.moveTo(value);
              }}
              onBlur={() => restoreIfEmpty("weight_kg")}
              className={`bare-input figure text-[64px] leading-[68px] ${weightIsSet ? "text-ink" : "text-faint"}`}
              // Digits are 1ch wide, the decimal comma much less.
              style={{ width: `${Math.max(weightText.replace(/[,.]/, "").length, 2) + (/[,.]/.test(weightText) ? 0.45 : 0.1)}ch` }}
            />
            <span className="label absolute bottom-3 left-full pl-1">kg</span>
          </label>
          <StepButton label="Ajouter 100 grammes" onClick={() => stepWeight(1)} path="M12 6v12M6 12h12" />
        </div>

        <div className="mb-4 mt-1 flex h-8 items-center justify-center">
          {weightIsSet ? (
            <p className="label">{draft.weight_kg === undefined ? "Pesée enregistrée" : "Nouvelle pesée"}</p>
          ) : lastWeighIn ? (
            <button
              type="button"
              onClick={() => edit({ weight_kg: toText(suggestedWeight) })}
              className="press label relative rounded-full bg-elevated px-3 py-2 after:absolute after:-inset-2"
            >
              Comme le {formatDayMonth(lastWeighIn.date)}
            </button>
          ) : (
            <p className="label">Glisse la règle</p>
          )}
        </div>

        <WeightRuler
          key={`${date}:${saved?.weight_kg ?? ""}`}
          ref={ruler}
          initial={toValue(weightText) ?? suggestedWeight}
          onChange={(weight) => edit({ weight_kg: toText(weight) })}
        />
      </div>

      <hr className="border-line" />

      {/* ----- Calories ----- */}
      <div className="flex items-center gap-5">
        <Ring size={152} stroke={12} ratio={targetKcal > 0 ? kcal / targetKcal : 0}>
          <label className="flex flex-col items-center">
            <span className="sr-only">Calories du jour</span>
            <input
              inputMode="numeric"
              enterKeyHint="done"
              autoComplete="off"
              placeholder="0"
              value={kcalText}
              onFocus={(event) => event.target.select()}
              onChange={(event) => edit({ kcal: event.target.value })}
              onBlur={() => restoreIfEmpty("kcal")}
              className="bare-input figure w-28 text-[40px] leading-[44px]"
            />
            <span className="label">kcal</span>
          </label>
        </Ring>

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="label">{kcalLeft > 0 ? "Reste" : "Cible atteinte"}</p>
            <p className={`figure text-[28px] leading-8 ${kcalLeft > 0 ? "" : "text-success"}`}>
              {kcalLeft > 0 ? formatNumber(kcalLeft) : `+${formatNumber(-kcalLeft)}`}
            </p>
            <p className="num text-sm text-muted">sur {formatNumber(targetKcal)} kcal</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {KCAL_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                aria-label={`${step > 0 ? "Ajouter" : "Retirer"} ${Math.abs(step)} kcal`}
                disabled={kcal + step <= 0}
                onClick={() => edit({ kcal: String(Math.round(kcal) + step) })}
                className="press num min-h-11 rounded-full bg-elevated text-sm font-bold disabled:opacity-40"
              >
                {formatSigned(step)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ----- Macros and steps ----- */}
      <details>
        <summary className="flex min-h-11 items-center justify-between rounded-xl">
          <span className="label">Macros et pas</span>
          <Chevron />
        </summary>
        <div className="grid grid-cols-2 gap-3 pt-2">
          {EXTRA_FIELDS.map(({ name, label, unit }) => (
            <label key={name}>
              <span className="label">
                {label} {unit && <span className="normal-case">({unit})</span>}
              </span>
              <input
                inputMode={name === "steps" ? "numeric" : "decimal"}
                autoComplete="off"
                placeholder="—"
                value={draft[name] ?? (saved?.[name] != null ? toText(saved[name]) : "")}
                onFocus={(event) => event.target.select()}
                onChange={(event) => edit({ [name]: event.target.value })}
                onBlur={() => restoreIfEmpty(name)}
                className="field"
              />
            </label>
          ))}
        </div>
      </details>

      {/* ----- Save ----- */}
      {/* Sticky: always under the thumb as soon as something changed. */}
      <div
        className={`space-y-2 ${
          canSave || pending || !parsed.ok ? "sticky bottom-[max(12px,env(safe-area-inset-bottom))] z-10" : ""
        }`}
      >
        {canSave || pending || !parsed.ok ? (
          <div className="flex gap-2 rounded-full bg-surface">
            <button
              type="button"
              aria-label="Annuler la saisie"
              onClick={reset}
              disabled={pending}
              className="press btn-secondary grid w-[50px] shrink-0 place-items-center !p-0"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <button type="submit" disabled={!canSave || pending} className="press btn-primary num flex-1 !px-3">
              {pending ? "Enregistrement…" : summary ? `Noter ${summary}` : "Enregistrer"}
            </button>
          </div>
        ) : (
          <DayStatus entry={saved} />
        )}
        <p role="status" className="rounded-full bg-surface py-1 text-center text-sm text-danger empty:hidden">
          {!parsed.ok
            ? "Une valeur semble fausse : vérifie ta saisie."
            : state.status === "error" && state.date === date && canSave && !pending
              ? state.message
              : null}
        </p>
      </div>
    </form>
  );
}

/** Takes the place of the button when there is nothing to save. */
function DayStatus({ entry }: { entry: DailyEntry | undefined }) {
  const hasWeight = entry?.weight_kg != null;
  const hasKcal = entry?.kcal != null;
  const text =
    hasWeight && hasKcal
      ? "Journée complète"
      : hasWeight
        ? "Poids noté, restent les calories"
        : hasKcal
          ? "Calories notées, reste la pesée"
          : "Rien de noté pour l’instant";
  return (
    <p className="flex min-h-[50px] items-center justify-center gap-2 text-[15px] font-bold" role="status">
      {(hasWeight || hasKcal) && (
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="11" fill="var(--success)" />
          <path
            d="M7.5 12.5l3 3 6-6.5"
            fill="none"
            stroke="var(--surface)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {text}
    </p>
  );
}

function StepButton({ label, onClick, path }: { label: string; onClick: () => void; path: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="press grid size-12 shrink-0 place-items-center rounded-full bg-elevated"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <path d={path} />
      </svg>
    </button>
  );
}

type WeekStripProps = {
  today: string;
  selected: string;
  onSelect: (date: string) => void;
  entryByDate: Map<string, DailyEntry>;
  targetKcal: number;
};

/** One week of days: the ring is the calories, the green dot the weigh-in. */
function WeekStrip({ today, selected, onSelect, entryByDate, targetKcal }: WeekStripProps) {
  const monday = weekStartOf(selected);
  const nextWeek = addDays(selected, 7);
  const isCurrentWeek = monday === weekStartOf(today);

  return (
    <div>
      <div className="-mx-2 -mt-2 mb-1 flex items-center justify-between">
        <WeekButton label="Semaine précédente" onClick={() => onSelect(addDays(selected, -7))} flip />
        <p className="label">{isCurrentWeek ? "Cette semaine" : `Semaine du ${formatDayMonth(monday)}`}</p>
        <WeekButton
          label="Semaine suivante"
          disabled={isCurrentWeek}
          onClick={() => onSelect(nextWeek > today ? today : nextWeek)}
        />
      </div>
      <div className="-mx-2 grid grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => {
          const entry = entryByDate.get(day);
          const isToday = day === today;
          const done = [entry?.weight_kg != null && "pesée notée", entry?.kcal != null && "calories notées"];
          return (
            <button
              key={day}
              type="button"
              disabled={day > today}
              aria-pressed={day === selected}
              aria-label={[formatLongDay(day), ...done].filter(Boolean).join(", ")}
              onClick={() => onSelect(day)}
              className={`press flex flex-col items-center gap-1.5 rounded-2xl py-2 disabled:opacity-40 ${
                day === selected ? "bg-elevated" : ""
              }`}
            >
              <span className="label">{formatWeekday(day)}</span>
              <Ring
                size={38}
                stroke={3}
                ratio={targetKcal > 0 ? (entry?.kcal ?? 0) / targetKcal : 0}
                className={day === selected ? "[--elevated:var(--line)]" : ""}
              >
                <span
                  className={`num grid size-7 place-items-center rounded-full font-display text-sm font-bold ${
                    isToday ? "bg-inverse text-on-inverse" : ""
                  }`}
                >
                  {Number(day.slice(-2))}
                </span>
              </Ring>
              <span className={`size-1.5 rounded-full ${entry?.weight_kg != null ? "bg-success" : "bg-transparent"}`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function WeekButton({
  label,
  onClick,
  disabled,
  flip,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  flip?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`press grid size-11 place-items-center rounded-full disabled:opacity-30 ${flip ? "-scale-x-100" : ""}`}
    >
      <Chevron />
    </button>
  );
}
