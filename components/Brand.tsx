/** Logo: a rice bowl (밥) drawn with Maru's strokes, white on the plum tile, with its green dot. */
export function BrandTile({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="12" fill="var(--inverse)" />
      <path
        d="M16 32h32a16 16 0 0 1-32 0z"
        fill="none"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="19" r="4.5" fill="#6cd499" />
    </svg>
  );
}

export function BrandHeader({ date }: { date: string }) {
  return (
    <header className="flex items-center justify-between px-1 pb-3 pt-4">
      <h1 className="flex items-center gap-2 text-accent">
        <BrandTile />
        <span className="font-display text-[28px] font-bold leading-8 tracking-tight">Bapdo</span>
      </h1>
      <p className="label rounded-full bg-surface px-3 py-1 shadow-[0_0_0_1px_var(--line)]">{date}</p>
    </header>
  );
}
