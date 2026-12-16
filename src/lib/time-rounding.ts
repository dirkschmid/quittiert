/**
 * Rundung erfasster Zeiten (Einstellungen › Zeiterfassung): eine Regel für alle Einträge, angewandt beim Speichern,
 * damit das Angezeigte genau das Abgerechnete ist. Von und Bis bleiben unverändert, nur die Dauer wird gerundet.
 * Schritt 1 = ganze Minute (Standard, wie vor der Einstellung). Ein angefangener Eintrag zählt mindestens einen Schritt,
 * auch beim Abrunden: Aus 3 Minuten wird nie 0.
 */
export const ROUNDING_STEPS = [1, 5, 10, 15, 30] as const;
export type RoundingStep = (typeof ROUNDING_STEPS)[number];
export const ROUNDING_MODES = ["nearest", "up", "down"] as const;
export type RoundingMode = (typeof ROUNDING_MODES)[number];
export const ROUNDING_MODE_LABELS: Record<RoundingMode, string> = { nearest: "kaufmännisch", up: "aufrunden", down: "abrunden" };

export type TimeRounding = { step: number; mode: RoundingMode };
export const NO_ROUNDING: TimeRounding = { step: 1, mode: "nearest" };

export function roundMinutes(minutes: number, rounding: TimeRounding = NO_ROUNDING): number {
  const m = Math.max(0, Math.round(minutes));
  const step = Math.max(1, Math.round(rounding.step));
  if (step === 1) return Math.max(1, m);
  const q = m / step;
  const n = rounding.mode === "up" ? Math.ceil(q) : rounding.mode === "down" ? Math.floor(q) : Math.round(q);
  return Math.max(step, n * step);
}

export const isRoundingMode = (v: unknown): v is RoundingMode => typeof v === "string" && (ROUNDING_MODES as readonly string[]).includes(v);
export const asRounding = (step: number | null | undefined, mode: string | null | undefined): TimeRounding => ({ step: step && step > 0 ? step : 1, mode: isRoundingMode(mode) ? mode : "nearest" });
