"use client";

import { useState, useSyncExternalStore } from "react";

export type WeeklyReportOption = { weekStart: string; label: string; text: string };

type Props = { reports: WeeklyReportOption[]; defaultWeek: string };

const noopSubscribe = () => () => {};

/** Fallback when the Clipboard API is unavailable or refused. */
function copyWithTextarea(text: string): boolean {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  textarea.remove();
  return ok;
}

export function WeeklyExport({ reports, defaultWeek }: Props) {
  const [weekStart, setWeekStart] = useState(defaultWeek);
  const [status, setStatus] = useState<string | null>(null);
  const report = reports.find((option) => option.weekStart === weekStart) ?? reports[0];

  // navigator.share only exists in the browser (mainly on mobile); false during server rendering.
  const canShare = useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );

  async function copy() {
    let copied = false;
    try {
      await navigator.clipboard.writeText(report.text);
      copied = true;
    } catch {
      copied = copyWithTextarea(report.text);
    }
    setStatus(copied ? "Copié — colle-le dans ton IA" : "Copie impossible, utilise l’aperçu ci-dessous");
  }

  async function share() {
    try {
      await navigator.share({ title: `Bilan semaine du ${report.label}`, text: report.text });
      setStatus(null);
    } catch (error) {
      // AbortError = the user closed the share sheet.
      if ((error as Error).name !== "AbortError") setStatus("Partage impossible");
    }
  }

  return (
    <div className="space-y-6">
      <label className="block">
        <span className="text-xs text-muted">Semaine</span>
        <select
          value={weekStart}
          onChange={(event) => {
            setWeekStart(event.target.value);
            setStatus(null);
          }}
          className="field"
        >
          {reports.map((option) => (
            <option key={option.weekStart} value={option.weekStart}>
              Semaine du {option.label}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        {canShare && (
          <button
            type="button"
            onClick={share}
            className="rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-ink"
          >
            Partager
          </button>
        )}
        <button
          type="button"
          onClick={copy}
          className={
            canShare
              ? "rounded-full px-4 py-3 text-sm font-medium text-ink underline underline-offset-4"
              : "rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-ink"
          }
        >
          Copier
        </button>
        {status && (
          <p role="status" className="text-sm text-muted">
            {status}
          </p>
        )}
      </div>

      <details>
        <summary className="cursor-pointer text-sm text-muted">Aperçu du bilan</summary>
        <pre className="num mt-4 max-h-96 overflow-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-muted">
          {report.text}
        </pre>
      </details>
      <p className="text-xs text-faint">
        Le bilan contient tes données, tes cibles et la consigne pour l’IA. Applique sa proposition dans les
        réglages ci-dessous.
      </p>
    </div>
  );
}
