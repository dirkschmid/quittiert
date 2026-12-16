/**
 * Dauer-Eingaben aus der Zeiterfassung → Minuten.
 * Akzeptiert: „2,5h“ · „2.5 h“ · „02:30“ · „2:30“ · „90m“ · „90 min“ · „1h 30m“ · „1 Std 30 Min“ · „1,5“ (Stunden)
 */
export function parseDuration(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, " ");
  if (!s) return null;

  const hm = s.match(/^(\d{1,3}):([0-5]\d)$/);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2]);

  const combined = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:h|std\.?|stunden?)\s*(\d+)\s*(?:m|min\.?|minuten?)?$/);
  if (combined) return Math.round(num(combined[1]) * 60) + Number(combined[2]);

  const hours = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:h|std\.?|stunden?)?$/);
  if (hours) return Math.round(num(hours[1]) * 60);

  const minutes = s.match(/^(\d+)\s*(?:m|min\.?|minuten?)$/);
  if (minutes) return Number(minutes[1]);

  return null;
}

const num = (v: string) => Number(v.replace(",", "."));

/** 150 → „2:30“ */
export function formatDuration(minutes: number): string {
  const sign = minutes < 0 ? "-" : "";
  const m = Math.abs(Math.round(minutes));
  return `${sign}${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

/** 150 → „2,5 h“ (Dezimalstunden für Summen) */
export const formatHours = (minutes: number, digits = 2) =>
  `${(minutes / 60).toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: digits })} h`;

/** Sekunden → „01:02:03“ (Live-Stoppuhr) */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((v) => String(v).padStart(2, "0")).join(":");
}

/** „09:00“ + 135 → „11:15“; über Mitternacht weiter ab 00:00. Ungültige Uhrzeit → "" */
export function addMinutesToTime(hhmm: string, minutes: number): string {
  const a = hhmm.match(/^(\d{1,2}):(\d{2})$/);
  if (!a) return "";
  const total = (((Number(a[1]) * 60 + Number(a[2]) + Math.round(minutes)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** „09:15“ + „11:45“ → 150; über Mitternacht (Ende < Start) → +24 h */
export function minutesBetween(from: string, to: string): number | null {
  const a = from.match(/^(\d{1,2}):(\d{2})$/);
  const b = to.match(/^(\d{1,2}):(\d{2})$/);
  if (!a || !b) return null;
  let diff = Number(b[1]) * 60 + Number(b[2]) - (Number(a[1]) * 60 + Number(a[2]));
  if (diff < 0) diff += 24 * 60;
  return diff;
}

/** Minuten → Dezimalstunden für Rechnungsmengen (auf 2 Nachkommastellen, kaufmännisch) */
export const minutesToInvoiceHours = (minutes: number) => Math.round((minutes / 60) * 100) / 100;
