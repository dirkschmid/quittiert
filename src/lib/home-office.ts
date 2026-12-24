/**
 * Tagespauschale fürs Homeoffice (§ 4 Abs. 5 Satz 1 Nr. 6c EStG): 6 € je Tag, höchstens 1.260 € im Jahr. Die Grenze gilt
 * je Person für alle Tätigkeiten zusammen, deshalb gehen Tage aus dem Hauptjob (Anlage N) davon ab. Rein und testbar.
 */
export const DAY_RATE = 6;
export const MAX_DAYS = 210;
/** Seit 2023 gelten 6 € und 1.260 €; frühere Jahre hatten andere Beträge */
export const FIRST_YEAR = 2023;

export type HomeOfficeData = {
  /** Bestätigte Tage "2026-12-24" */
  days: string[];
  /** Tage je Jahr, die schon für den Hauptjob angesetzt werden */
  otherJobDays: Record<number, number>;
};
export const NO_HOME_OFFICE: HomeOfficeData = { days: [], otherJobDays: {} };

/** So viele Tage bleiben im Jahr für die Selbständigkeit */
export const dayLimit = (otherJobDays: number) => Math.max(0, MAX_DAYS - Math.max(0, otherJobDays));

/** Die Tage, die zählen: je Jahr die ersten bis zur Höchstzahl, aufsteigend */
export function countedDays({ days, otherJobDays }: HomeOfficeData): string[] {
  const used: Record<number, number> = {};
  return [...new Set(days)].sort().filter((d) => {
    const year = Number(d.slice(0, 4));
    if (year < FIRST_YEAR) return false;
    used[year] = (used[year] ?? 0) + 1;
    return used[year] <= dayLimit(otherJobDays[year] ?? 0);
  });
}

export const homeOfficeAmount = (days: number) => days * DAY_RATE;
export const dayCount = (n: number) => `${n} ${n === 1 ? "Tag" : "Tage"}`;

/** Zeile der Anlage EÜR: der Vordruck 2026 hat davor eine Zeile mehr */
export const homeOfficeRow = (year: number) => (year >= 2026 ? 67 : 66);

/** Wochen eines Monats, montags beginnend; null = Tag gehört nicht zum Monat */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const count = new Date(year, month + 1, 0).getDate();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells: (string | null)[] = [...Array<null>(offset).fill(null), ...Array.from({ length: count }, (_, i) => `${year}-${String(month + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}
