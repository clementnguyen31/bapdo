import type { ReactNode } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="py-10">
      <h2 className="mb-5 text-xs font-medium uppercase tracking-[0.08em] text-faint">{title}</h2>
      {children}
    </section>
  );
}
