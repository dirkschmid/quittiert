import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Kleiner Fortschrittsring („3 von 5“): füllt im Akzent, wechselt bei vollständig auf Emerald mit Häkchen.
 * Die Zahl steht immer als Text daneben oder im Ring, Farbe ist nie das einzige Signal.
 */
export function ProgressRing({ value, max, size = 40, label, className }: { value: number; max: number; size?: number; label: string; className?: string }) {
  const done = max > 0 && value >= max;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      data-done={done || undefined}
      className={cn("relative inline-flex shrink-0 items-center justify-center", done ? "text-status-paid" : "text-primary", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        {done ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <span className="num text-xs font-semibold text-foreground">{value}</span>}
      </span>
    </span>
  );
}
