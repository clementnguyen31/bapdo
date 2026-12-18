import type { FormState } from "@/app/actions";

type Props = { label: string; pending: boolean; state: FormState; primary?: boolean };

export function SubmitRow({ label, pending, state, primary = false }: Props) {
  return (
    <div className="flex items-center gap-4">
      <button
        type="submit"
        disabled={pending}
        className={`press ${primary ? "btn-primary" : "btn-secondary"} shrink-0 disabled:opacity-50`}
      >
        {pending ? "…" : label}
      </button>
      {state.message && (
        <p role="status" className={`text-sm ${state.status === "error" ? "text-danger" : "text-muted"}`}>
          {state.message}
        </p>
      )}
    </div>
  );
}
