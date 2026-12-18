import type { ReactNode } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2 className="label mb-4">{title}</h2>
      {children}
    </section>
  );
}

/** Same card, folded by default: for what isn't needed every day. */
export function FoldedSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="card">
      <summary className="-m-5 flex items-center justify-between rounded-[20px] p-5">
        <h2 className="label">{title}</h2>
        <Chevron />
      </summary>
      <div className="pt-6">{children}</div>
    </details>
  );
}

export function Chevron() {
  return (
    <svg
      className="chevron shrink-0 text-muted"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}
