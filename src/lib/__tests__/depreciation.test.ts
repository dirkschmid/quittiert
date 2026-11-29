import { describe, expect, it } from "vitest";
import { bookValueAt, contributionValue, depreciationIn, monthlySchedule, registerRow, yearlySchedule } from "../depreciation";

const sum = (m: Map<string, number>) => Math.round([...m.values()].reduce((s, v) => s + v, 0) * 100) / 100;

describe("AfA linear und monatsgenau", () => {
  it("Kauf im Dezember: im ersten Jahr nur 1/36 (3 Jahre), Summe genau die Kosten", () => {
    const a = { acquiredAt: "2026-12-15", cost: 1800, usefulLifeMonths: 36 };
    const y = yearlySchedule(a);
    expect(y[0]).toEqual({ year: 2026, amount: 50, bookValueEnd: 1750 });
    expect(y.map((r) => r.year)).toEqual([2026, 2027, 2028, 2029]);
    expect(y[1].amount).toBe(600);
    expect(y.at(-1)).toEqual({ year: 2029, amount: 550, bookValueEnd: 0 });
    expect(sum(monthlySchedule(a))).toBe(1800);
  });

  it("Kauf im Januar: volles erstes Jahr, Anschaffungsmonat zählt voll", () => {
    const y = yearlySchedule({ acquiredAt: "2026-01-31", cost: 1300, usefulLifeMonths: 13 * 12 });
    expect(y[0].amount).toBe(100);
    expect(y).toHaveLength(13);
  });

  it("ungerade Beträge: Rundung landet im letzten Monat, Summe stimmt auf den Cent", () => {
    const a = { acquiredAt: "2026-03-10", cost: 1000, usefulLifeMonths: 84 };
    expect(sum(monthlySchedule(a))).toBe(1000);
    expect(bookValueAt(a, "2033-02-28")).toBe(0);
  });

  it("Computer (1 Jahr, BMF): ganz im Anschaffungsjahr, auch bei Kauf im Dezember", () => {
    const a = { acquiredAt: "2026-12-03", cost: 2199.16, usefulLifeMonths: 12, fullFirstYear: true };
    expect(yearlySchedule(a)).toEqual([{ year: 2026, amount: 2199.16, bookValueEnd: 0 }]);
    expect(depreciationIn(a, "2026-12-01", "2026-12-31")).toBe(2199.16);
    expect(depreciationIn(a, "2026-01-01", "2026-11-30")).toBe(0);
  });

  it("Zeitraum Quartal und Monat: anteilig", () => {
    const a = { acquiredAt: "2026-02-01", cost: 1200, usefulLifeMonths: 60 };
    expect(depreciationIn(a, "2026-01-01", "2026-03-31")).toBe(40);
    expect(depreciationIn(a, "2026-01-01", "2026-12-31")).toBe(220);
  });

  it("Abgang: AfA bis einschließlich Abgangsmonat, danach nichts; Restbuchwert bleibt stehen", () => {
    const a = { acquiredAt: "2026-01-01", cost: 1200, usefulLifeMonths: 60, disposedAt: "2027-06-15" };
    expect(depreciationIn(a, "2027-01-01", "2027-12-31")).toBe(120);
    expect(bookValueAt(a, "2027-06-30")).toBe(840);
    expect(depreciationIn(a, "2028-01-01", "2028-12-31")).toBe(0);
  });

  it("ohne Kosten oder Nutzungsdauer: keine AfA", () => {
    expect(monthlySchedule({ acquiredAt: "2026-01-01", cost: 0, usefulLifeMonths: 12 }).size).toBe(0);
    expect(monthlySchedule({ acquiredAt: "2026-01-01", cost: 100, usefulLifeMonths: 0 }).size).toBe(0);
  });
});

describe("Einlage aus dem Privatvermögen", () => {
  it("Computer, vor über einem Jahr privat gekauft: Einlagewert 0, nichts abzuschreiben", () => {
    const v = contributionValue({ privateCost: 2400, privateAcquiredAt: "2025-03-10", contributedAt: "2026-05-01", usefulLifeMonths: 12 });
    expect(v).toMatchObject({ value: 0, remainingMonths: 0 });
  });

  it("Computer, vier Monate vorher gekauft: 8/12 des Kaufpreises über die restlichen 8 Monate", () => {
    const v = contributionValue({ privateCost: 1500, privateAcquiredAt: "2026-01-20", contributedAt: "2026-05-02", usefulLifeMonths: 12 });
    expect(v).toMatchObject({ value: 1000, continued: 1000, remainingMonths: 8, withinThreeYears: true });
  });

  it("niedrigerer Zeitwert innerhalb von drei Jahren: der Zeitwert gilt", () => {
    const v = contributionValue({ privateCost: 1300, privateAcquiredAt: "2025-01-01", contributedAt: "2026-01-01", usefulLifeMonths: 156, fairValue: 600 });
    expect(v.continued).toBe(1200);
    expect(v.value).toBe(600);
  });

  it("älter als drei Jahre: nur mit Zeitwert", () => {
    const without = contributionValue({ privateCost: 1300, privateAcquiredAt: "2021-01-01", contributedAt: "2026-01-01", usefulLifeMonths: 156 });
    expect(without).toMatchObject({ value: 0, needsFairValue: true, withinThreeYears: false });
    expect(contributionValue({ privateCost: 1300, privateAcquiredAt: "2021-01-01", contributedAt: "2026-01-01", usefulLifeMonths: 156, fairValue: 400 }).value).toBe(400);
  });
});

describe("Anlagenverzeichnis je Zeitraum", () => {
  const year = (y: number) => [`${y}-01-01`, `${y}-12-31`] as const;
  const a = { acquiredAt: "2026-07-01", cost: 1200, usefulLifeMonths: 60 };

  it("Zugangsjahr: Zugang, AfA, Endwert; Folgejahr: Anfangswert", () => {
    expect(registerRow(a, ...year(2026))).toEqual({ start: 0, addition: 1200, afa: 120, disposal: 0, end: 1080 });
    expect(registerRow(a, ...year(2027))).toEqual({ start: 1080, addition: 0, afa: 240, disposal: 0, end: 840 });
    expect(registerRow(a, ...year(2025))).toBeNull();
  });

  it("Abgang: AfA bis zum Abgangsmonat, Restbuchwert als Abgang, Endwert 0", () => {
    const sold = { ...a, disposedAt: "2027-03-20" };
    expect(registerRow(sold, ...year(2027))).toEqual({ start: 1080, addition: 0, afa: 60, disposal: 1020, end: 0 });
    expect(registerRow(sold, ...year(2028))).toBeNull();
  });
});
