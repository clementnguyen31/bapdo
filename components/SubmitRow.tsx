import type { FormState } from "@/app/actions";

type Props = { label: string; pending: boolean; state: FormState };

export function SubmitRow({ label, pending, state }: Props) {
  return (
    <div className="flex items-center gap-4">
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-ink disabled:opacity-50"
      >
        {pending ? "…" : label}
      </button>
      {state.message && (
        <p role="status" className={`text-sm ${state.status === "error" ? "text-ink" : "text-muted"}`}>
          {state.message}
        </p>
      )}
    </div>
  );
}
