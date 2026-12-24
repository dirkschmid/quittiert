import { describe, expect, it } from "vitest";
import { countedDays, dayLimit, homeOfficeRow, monthWeeks } from "../home-office";
import { computeIncomeStatement } from "../reports";
import { monthPeriod, yearPeriod } from "../periods";
import { buildYearClose } from "../year-close";

const span = (year: number, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10));
const statement = (p: ReturnType<typeof yearPeriod>, days: string[], otherJobDays: Record<number, number> = {}) =>
  computeIncomeStatement([], [], p, { smallBusiness: false, method: "IST" }, () => ({ code: "x", label: "x" }), [], [], { days, otherJobDays });

describe("Tagespauschale", () => {
  it("zählt höchstens 210 Tage je Jahr, Tage im Hauptjob gehen davon ab", () => {
    expect(countedDays({ days: span(2026, 250), otherJobDays: {} })).toHaveLength(210);
    expect(countedDays({ days: [...span(2025, 100), ...span(2026, 100)], otherJobDays: { 2026: 180 } })).toHaveLength(130);
    expect(dayLimit(300)).toBe(0);
  });

  it("zählt jeden Tag einmal und nichts vor 2023", () => {
    expect(countedDays({ days: ["2026-02-02", "2026-01-01", "2026-02-02", "2022-12-31"], otherJobDays: {} })).toEqual(["2026-01-01", "2026-02-02"]);
  });

  it("steht in der EÜR mit der Zeile des Jahres, je Monat ein Eintrag", () => {
    const s = statement(yearPeriod(2026), ["2026-01-05", "2026-01-06", "2026-03-02"]);
    expect(s.expenses).toMatchObject([{ key: "homeoffice", ref: "Zeile 67", amount: 18 }]);
    expect(s.expenses[0].entries.map((e) => e.amount)).toEqual([12, 6]);
    expect(s.profit).toBe(-18);
    expect(homeOfficeRow(2025)).toBe(66);
    expect(statement(yearPeriod(2025), ["2026-01-05"]).expenses).toEqual([]);
  });

  it("die Jahresgrenze gilt auch in der Auswertung eines Monats", () => {
    const days = span(2026, 59); // Januar und Februar
    expect(statement(monthPeriod(2026, 1), days, { 2026: 170 }).totalExpenses).toBe(9 * 6);
    expect(statement(monthPeriod(2026, 2), days, { 2026: 170 }).totalExpenses).toBe(0);
  });

  it("Kalender beginnt montags und enthält jeden Tag", () => {
    const weeks = monthWeeks(2026, 1); // Februar 2026: 1. ist ein Sonntag
    expect(weeks[0]).toEqual([null, null, null, null, null, null, "2026-02-01"]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(28);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("Jahresabschluss: offen, erledigt oder gar nicht dabei", () => {
    const check = (homeOffice: number | null) =>
      buildYearClose({ year: 2026, inbox: 0, clarify: 0, bankUnmatched: null, drafts: 0, openMinutes: null, vat: null, manual: [], homeOffice }).checks.find((c) => c.id === "homeoffice");
    expect(check(3)).toMatchObject({ done: false, href: "/homeoffice?jahr=2026" });
    expect(check(0)?.done).toBe(true);
    expect(check(null)).toBeUndefined();
  });
});
