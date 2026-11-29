"use client";

import { useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/format";

const DURATION = 450;

/**
 * Betrag, der bei geänderter Zahl kurz weich zum neuen Wert zählt (nicht beim ersten Anzeigen: kein Flackern,
 * der Serverstand steht sofort da). Bei „weniger Bewegung“ springt er ohne Zählen.
 */
export function AnimatedCurrency({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);

  useEffect(() => {
    if (current.current === value) return;
    const from = current.current;
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = instant ? 1 : Math.min(1, (now - start) / DURATION);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = t === 1 ? value : from + (value - from) * eased;
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <span className={className}>{formatCurrency(shown)}</span>;
}
