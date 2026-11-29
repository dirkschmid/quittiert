/** Datums-Hilfen für YYYY-MM-DD-Strings (zeitzonenstabil, keine UTC-Verschiebung). */

export const toDateInput = (d: Date | string | null | undefined): string => {
  if (!d) return "";
  const date = new Date(d);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/** YYYY-MM-DD → Date um 12:00 Uhr lokal (vermeidet Datumssprünge durch Zeitzonen). */
export const fromDateInput = (s: string | null | undefined): Date | null => {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0);
};

export const addDays = (s: string, days: number): string => {
  const d = fromDateInput(s);
  if (!d) return "";
  d.setDate(d.getDate() + days);
  return toDateInput(d);
};

export const todayInput = () => toDateInput(new Date());

const berlinDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });

/** Heutiges Datum in Berlin als Date um 12:00 Uhr lokal, unabhängig von der Zeitzone des Servers (z. B. UTC im Container). */
export const berlinToday = (now = new Date()): Date => fromDateInput(berlinDay.format(now))!;

/** Leistungszeitraum „Vormonat“: erster bis letzter Tag des Monats vor dem Datum (YYYY-MM-DD) */
export function previousMonthRange(date: string): { serviceDateStart: string; serviceDateEnd: string } {
  const [y, m] = date.split("-").map(Number);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  const last = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  const mm = String(pm).padStart(2, "0");
  return { serviceDateStart: `${py}-${mm}-01`, serviceDateEnd: `${py}-${mm}-${last}` };
}
