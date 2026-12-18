"use client";

import { useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent, type Ref } from "react";

export type WeightRulerHandle = { moveTo: (weight: number) => void };

type Props = {
  /** Weight under the needle at first. The ruler covers ±10 kg around it. */
  initial: number;
  onChange: (weight: number) => void;
  ref: Ref<WeightRulerHandle>;
};

const TICK_PX = 10; // one tick = 0.1 kg
const RANGE_KG = 10;

/**
 * Ruler dragged under a fixed needle. It relies on native scrolling, so momentum and snapping
 * are the phone's own. Pointer-only: the number above it is a regular input.
 */
export function WeightRuler({ initial, onChange, ref }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const scale = useRef<HTMLDivElement>(null);
  // Only scrolls started by the user change the weight, not the ones from moveTo().
  const userScrolling = useRef(false);
  const drag = useRef<{ x: number; scrollLeft: number } | null>(null);
  const lastTick = useRef<number | null>(null);

  // Fixed at mount: the scale must not move while the weight changes.
  const [{ startTick, firstTick }] = useState(() => ({
    startTick: Math.round(initial * 10),
    firstTick: (Math.round(initial) - RANGE_KG) * 10,
  }));
  const ticks = Array.from({ length: RANGE_KG * 20 + 1 }, (_, i) => firstTick + i);

  function moveTo(weight: number) {
    userScrolling.current = false;
    lastTick.current = Math.round(weight * 10);
    if (!scroller.current || !scale.current) return;
    scale.current.style.transform = "none";
    scroller.current.scrollLeft = (lastTick.current - firstTick) * TICK_PX;
  }

  useImperativeHandle(ref, () => ({ moveTo }));
  useLayoutEffect(() => {
    moveTo(initial);
    // Mount only: the parent remounts the ruler (key) when the day changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleScroll() {
    if (!userScrolling.current || !scroller.current) return;
    const index = Math.round(scroller.current.scrollLeft / TICK_PX);
    const tick = firstTick + Math.min(Math.max(index, 0), ticks.length - 1);
    if (tick === lastTick.current) return;
    lastTick.current = tick;
    onChange(tick / 10);
  }

  // Touch scrolls natively; a mouse needs its own drag.
  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    userScrolling.current = true;
    if (event.pointerType !== "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, scrollLeft: event.currentTarget.scrollLeft };
  }
  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    event.currentTarget.scrollLeft = drag.current.scrollLeft - (event.clientX - drag.current.x);
  }
  function endDrag() {
    drag.current = null;
  }

  return (
    <div className="relative" aria-hidden>
      <div
        ref={scroller}
        className="ruler"
        tabIndex={-1}
        onScroll={handleScroll}
        onWheel={() => (userScrolling.current = true)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {/* Half a container minus half a tick on each side: scrollLeft 0 is the first tick. */}
        <div
          ref={scale}
          className="flex h-14 w-max items-start"
          style={{
            paddingInline: `calc(50cqw - ${TICK_PX / 2}px)`,
            // Server HTML can't be pre-scrolled: shift the scale until moveTo() takes over.
            transform: `translateX(${(firstTick - startTick) * TICK_PX}px)`,
          }}
        >
          {ticks.map((tick) => {
            const height = tick % 10 === 0 ? 32 : tick % 5 === 0 ? 22 : 14;
            return (
              <div key={tick} className="relative flex shrink-0 snap-center justify-center" style={{ width: TICK_PX }}>
                <span className={`w-0.5 rounded-full ${tick % 10 === 0 ? "bg-muted" : "bg-line"}`} style={{ height }} />
                {tick % 10 === 0 && <span className="label absolute top-10">{tick / 10}</span>}
              </div>
            );
          })}
        </div>
      </div>
      <span className="pointer-events-none absolute left-1/2 top-0 h-10 w-1 -translate-x-1/2 rounded-full bg-accent" />
    </div>
  );
}
