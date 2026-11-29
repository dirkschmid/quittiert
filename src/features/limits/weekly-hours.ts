import { addDays, fromDateInput } from "@/lib/dates";

/** Ein Tagessatz zählt als so viele Stunden. */
export const HOURS_PER_DAY = 8;
/** Ab diesem Anteil des Limits wird gewarnt. */
export const NEAR_RATIO = 0.75;
const MAX_SPAN_DAYS = 3660;

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Stunden einer Rechnungsposition: Stunde = Menge, Tag = 8 Stunden, alles andere zählt nicht. */
export function itemHours(unitCode: string, quantity: number): number {
  if (!Number.isFinite(quantity)) return 0;
  if (unitCode === "HUR") return quantity;
  if (unitCode === "DAY") return quantity * HOURS_PER_DAY;
  return 0;
}

/** Montag der Woche (YYYY-MM-DD) – Wochen laufen Montag bis Sonntag. */
export function mondayOf(iso: string): string {
  const d = fromDateInput(iso);
  if (!d) return "";
  return addDays(iso, -((d.getDay() + 6) % 7));
}

/** ISO-Kalenderwoche eines Datums. */
export function isoWeek(iso: string): number {
  const d = fromDateInput(iso)!;
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export type HoursSource = {
  hours: number;
  /** Leistungszeitraum; fehlt er, zählt das Rechnungsdatum als Leistungstag */
  start: string | null;
  end: string | null;
  fallback: string;
};

/**
 * Verteilt Stunden gleichmäßig nach Kalendertagen auf die Wochen des Leistungszeitraums.
 * Wer eine Rechnung über einen längeren Zeitraum streckt, belastet jede Woche nur anteilig.
 */
export function allocateHours(hours: number, startIso: string, endIso: string): Map<string, number> {
  const out = new Map<string, number>();
  if (!hours) return out;
  const start = startIso || endIso;
  let end = endIso || startIso;
  if (!start) return out;
  if (end < start) end = start;
  const days: string[] = [];
  for (let d = start, n = 0; d <= end && n < MAX_SPAN_DAYS; d = addDays(d, 1), n++) days.push(d);
  const perDay = hours / days.length;
  for (const d of days) {
    const week = mondayOf(d);
    out.set(week, (out.get(week) ?? 0) + perDay);
  }
  return out;
}

/** Summe je Woche (Montag → Stunden) über alle Quellen. */
export function weeklyLoads(sources: HoursSource[]): Record<string, number> {
  const total = new Map<string, number>();
  for (const s of sources) {
    const start = s.start || s.end || s.fallback;
    const end = s.end || s.start || s.fallback;
    for (const [week, h] of allocateHours(s.hours, start, end)) total.set(week, (total.get(week) ?? 0) + h);
  }
  return Object.fromEntries([...total].map(([w, h]) => [w, r2(h)]));
}

export type LimitLevel = "ok" | "near" | "over";
export type LimitState = { used: number; limit: number; ratio: number; remaining: number; level: LimitLevel };

export function limitState(used: number, limit: number): LimitState {
  const u = r2(used);
  const ratio = limit > 0 ? u / limit : 0;
  // „bis maximal 8 h“: genau 8 ist erlaubt
  const level: LimitLevel = u > limit + 0.005 ? "over" : ratio >= NEAR_RATIO ? "near" : "ok";
  return { used: u, limit, ratio, remaining: r2(limit - u), level };
}

/** Wochen, in denen ein Beitrag (z. B. der Entwurf) das Limit sprengt: nur Wochen, die der Beitrag selbst berührt. */
export function exceededWeeks(base: Record<string, number>, own: Map<string, number>, limit: number) {
  const out: { week: string; hours: number; over: number }[] = [];
  for (const [week, h] of own) {
    if (h <= 0.005) continue;
    const hours = r2((base[week] ?? 0) + h);
    if (hours > limit + 0.005) out.push({ week, hours, over: r2(hours - limit) });
  }
  return out.sort((a, b) => a.week.localeCompare(b.week));
}

/** Wie viele Wochen Leistungszeitraum bräuchte man mindestens, um Stunden unter dem Limit zu halten. */
export const minWeeksFor = (hours: number, limit: number) => (limit > 0 ? Math.max(1, Math.ceil(hours / limit - 1e-9)) : 1);

/** „8“ → „8“, „7,5“ → „7,5“ */
export const formatLimitHours = (h: number) => h.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
