/**
 * Wiederkehrende Rechnungen: Stichtage, Leistungszeiträume und Platzhalter. Rein und testbar.
 * Datumswerte als JJJJ-MM-TT (lokale Kalenderdaten, keine Uhrzeiten).
 */

export type RecurringInterval = "MONTHLY" | "QUARTERLY" | "YEARLY";

export const INTERVAL_LABELS: Record<RecurringInterval, { label: string; every: string; months: number }> = {
  MONTHLY: { label: "Monatlich", every: "jeden Monat", months: 1 },
  QUARTERLY: { label: "Quartalsweise", every: "jedes Quartal", months: 3 },
  YEARLY: { label: "Jährlich", every: "jedes Jahr", months: 12 },
};

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const pad = (n: number) => String(n).padStart(2, "0");
const parts = (iso: string) => iso.slice(0, 10).split("-").map(Number) as [number, number, number];
const iso = (y: number, m0: number, d: number) => {
  const dt = new Date(Date.UTC(y, m0, d));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
};

/** Nächster Stichtag. Der Tag bleibt erhalten; hat der Zielmonat ihn nicht (31.01. → Februar), wird es der Monatsletzte. */
export function addInterval(date: string, interval: RecurringInterval, times = 1): string {
  const [y, m, d] = parts(date);
  const target = m - 1 + INTERVAL_LABELS[interval].months * times;
  const lastDay = new Date(Date.UTC(y, target + 1, 0)).getUTCDate();
  return iso(y, target, Math.min(d, lastDay));
}

/** Leistungszeitraum, den die Rechnung zum Stichtag abdeckt: Stichtag bis Tag vor dem nächsten. */
export function servicePeriod(start: string, interval: RecurringInterval): { start: string; end: string } {
  const [y, m, d] = parts(addInterval(start, interval));
  return { start: start.slice(0, 10), end: iso(y, m - 1, d - 1) };
}

export const isDue = (nextRunDate: string, today: string) => nextRunDate.slice(0, 10) <= today.slice(0, 10);

/**
 * Platzhalter in Betreff, Texten und Positionen, bezogen auf den Leistungszeitraum:
 * {monat} → „November 2026“, {quartal} → „4. Quartal 2026“, {jahr} → „2026“, {zeitraum} → „01.11.2026 – 30.11.2026“.
 */
export function fillPlaceholders(text: string, periodStart: string, interval: RecurringInterval): string {
  if (!text.includes("{")) return text;
  const [y, m] = parts(periodStart);
  const { start, end } = servicePeriod(periodStart, interval);
  const de = (v: string) => v.split("-").reverse().join(".");
  return text
    .replaceAll("{monat}", `${MONTHS[m - 1]} ${y}`)
    .replaceAll("{quartal}", `${Math.floor((m - 1) / 3) + 1}. Quartal ${y}`)
    .replaceAll("{jahr}", String(y))
    .replaceAll("{zeitraum}", `${de(start)} – ${de(end)}`);
}

/** Alle offenen Stichtage bis heute (für „2 fällige Abo-Rechnungen“), höchstens `limit`. */
export function dueDates(nextRunDate: string, interval: RecurringInterval, today: string, endDate: string | null, limit = 24): string[] {
  const out: string[] = [];
  let d = nextRunDate.slice(0, 10);
  while (isDue(d, today) && (!endDate || d <= endDate.slice(0, 10)) && out.length < limit) {
    out.push(d);
    d = addInterval(d, interval);
  }
  return out;
}
