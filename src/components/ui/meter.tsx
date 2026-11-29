import { cn } from "@/lib/utils";

/**
 * Ein Fortschrittsbalken für die ganze App: Kontingente, Budgets, Zahlungen, Umsatzgrenzen.
 * Farbe trägt Bedeutung (Akzent läuft, Amber ab der Warnschwelle, Rose drüber, Emerald fertig),
 * steht aber nie allein: Text daneben sagt dasselbe (DESIGN_PRINCIPLES §3).
 */
export type MeterTone = "accent" | "warn" | "over" | "done" | "muted";

const FILL: Record<MeterTone, string> = {
  accent: "bg-primary",
  warn: "bg-status-open",
  over: "bg-status-overdue",
  done: "bg-status-paid",
  muted: "bg-muted-foreground/40",
};
const TEXT: Record<MeterTone, string> = {
  accent: "text-foreground",
  warn: "text-status-open",
  over: "text-status-overdue",
  done: "text-status-paid",
  muted: "text-muted-foreground",
};
const SIZE = { xs: "h-1", sm: "h-1.5", md: "h-2", lg: "h-2.5" } as const;

/** Kontingent und Grenzen: bis zur Warnschwelle Akzent, dann Amber, ab 100 % Rose. */
export function quotaTone(ratio: number, warnAt = 0.8): MeterTone {
  return ratio >= 1 ? "over" : ratio >= warnAt ? "warn" : "accent";
}

/** Passende Schriftfarbe zum Ton, z. B. für die Prozentzahl neben dem Balken. */
export function meterText(tone: MeterTone) {
  return TEXT[tone];
}

export function Meter({
  value,
  max,
  tone = "accent",
  size = "sm",
  mark,
  label,
  role = "progressbar",
  minVisible = 0,
  className,
}: {
  value: number;
  max: number;
  tone?: MeterTone;
  size?: keyof typeof SIZE;
  /** Marke als Anteil (0 bis 1), z. B. die 80-%-Schwelle */
  mark?: number;
  label: string;
  role?: "progressbar" | "meter";
  /** Mindestbreite in Prozent, sobald etwas da ist (damit ein kleiner Anfang sichtbar bleibt) */
  minVisible?: number;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const width = value > 0 ? Math.max(pct, minVisible) : 0;
  return (
    <div
      role={role}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      data-tone={tone}
      className={cn("relative overflow-hidden rounded-full bg-muted", SIZE[size], className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-500", FILL[tone])} style={{ width: `${width}%` }} />
      {mark !== undefined && pct < 100 && <span className="absolute inset-y-0 w-px bg-foreground/25" style={{ left: `${mark * 100}%` }} aria-hidden />}
    </div>
  );
}
