import "server-only";
import { db } from "@/lib/db";
import { berlinToday, toDateInput } from "@/lib/dates";
import { FIRST_YEAR } from "@/lib/home-office";

/** Tage des Jahres mit erfasster Zeit bis heute */
async function workedDays(year: number): Promise<string[]> {
  const rows = await db.timeEntry.findMany({
    where: { date: { gte: new Date(year, 0, 1), lte: new Date(year, 11, 31, 23, 59, 59) } },
    select: { date: true },
  });
  const today = toDateInput(berlinToday());
  return [...new Set(rows.map((r) => toDateInput(r.date)))].filter((d) => d <= today).sort();
}

const loadDays = (year: number) => db.homeOfficeDay.findMany({ where: { date: { startsWith: `${year}-` } }, orderBy: { date: "asc" } });
const suggest = (worked: string[], decided: { date: string }[]) => {
  const known = new Set(decided.map((d) => d.date));
  return worked.filter((d) => !known.has(d));
};

/** Tage mit erfasster Zeit, zu denen es noch keine Entscheidung gibt */
export async function suggestedDays(year: number): Promise<string[]> {
  if (year < FIRST_YEAR) return [];
  const [worked, days] = await Promise.all([workedDays(year), loadDays(year)]);
  return suggest(worked, days);
}

export async function loadHomeOfficeYear(year: number) {
  const [worked, days, settings] = await Promise.all([workedDays(year), loadDays(year), db.homeOfficeYear.findUnique({ where: { year } })]);
  return {
    year,
    today: toDateInput(berlinToday()),
    days: days.filter((d) => d.atHome).map((d) => d.date),
    worked,
    suggested: suggest(worked, days),
    otherJobDays: settings?.otherJobDays ?? 0,
  };
}

export type HomeOfficeYearData = Awaited<ReturnType<typeof loadHomeOfficeYear>>;
