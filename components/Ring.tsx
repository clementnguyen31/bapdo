import type { ReactNode } from "react";

type Props = { size: number; stroke: number; ratio: number; children?: ReactNode; className?: string };

/** Progress ring, Maru's signature shape. Decorative: the value is always written next to it. */
export function Ring({ size, stroke, ratio, children, className = "" }: Props) {
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(ratio, 0), 1);
  const circle = { cx: size / 2, cy: size / 2, r: radius, fill: "none", strokeWidth: stroke };

  return (
    <div className={`relative grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle {...circle} stroke="var(--elevated)" />
        <circle
          {...circle}
          className="ring-progress"
          stroke="var(--accent)"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - progress)}
          // A round cap would still draw a dot at zero.
          opacity={progress === 0 ? 0 : 1}
        />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
