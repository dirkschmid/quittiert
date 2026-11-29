import { describe, expect, it } from "vitest";
import { compareFiling, deviationMessage, filedPeriodOf, type FiledSnapshot } from "../vat-filing";

const entry = (id: string, amount: number) => ({ id, amount, title: id, date: "2026-10-05", href: `/belege/${id}` });
const filed: FiledSnapshot = {
  payable: 825.87,
  lines: [
    { key: "kz81", ref: "Kz 81", amount: 6004, tax: 1140.76, entries: [entry("p1", 6004)] },
    { key: "kz66", ref: "Kz 66", amount: 314.89, entries: [entry("r1", 100), entry("r2", 214.89)] },
  ],
};

describe("Abgabe vergleichen", () => {
  it("ohne Änderung: keine Abweichung, keine Meldung", () => {
    const c = compareFiling(filed, filed);
    expect(c.changed).toBe(false);
    expect(deviationMessage("Oktober 2026", c)).toBeNull();
  });

  it("neue Vorsteuer: Abweichung mit Posten und Satz im Stil der App", () => {
    const now: FiledSnapshot = { payable: 705.87, lines: [filed.lines[0], { ...filed.lines[1], amount: 434.89, entries: [...filed.lines[1].entries, entry("r3", 120)] }] };
    const c = compareFiling(filed, now);
    expect(c.payableDiff).toBe(-120);
    expect(c.lines).toEqual([expect.objectContaining({ key: "kz66", diff: 120 })]);
    expect(c.entries).toEqual([expect.objectContaining({ kind: "neu", title: "r3", after: 120 })]);
    expect(deviationMessage("Oktober 2026", c)).toBe("Oktober 2026: 120,00 € Vorsteuer mehr als gemeldet. Korrigierte Voranmeldung nötig.");
  });

  it("geänderte und entfernte Posten, Umsatz niedriger als gemeldet", () => {
    const now: FiledSnapshot = { payable: 635.87, lines: [{ ...filed.lines[0], amount: 5004, tax: 950.76, entries: [entry("p1", 5004)] }, { ...filed.lines[1], amount: 314.89 }] };
    const c = compareFiling(filed, now);
    expect(c.entries).toEqual([expect.objectContaining({ kind: "geändert", before: 6004, after: 5004 })]);
    expect(deviationMessage("Q4 2026", c)).toBe("Q4 2026: Umsätze zu 19 % 1.000,00 € niedriger als gemeldet. Korrigierte Voranmeldung nötig.");
    const removed = compareFiling(filed, { ...filed, lines: [filed.lines[0], { ...filed.lines[1], entries: [entry("r1", 100)] }] });
    expect(removed.entries).toEqual([expect.objectContaining({ kind: "entfernt", title: "r2" })]);
  });

  it("Datum im gemeldeten Zeitraum", () => {
    const periods = [{ from: "2026-10-01", to: "2026-10-31", label: "Oktober 2026" }];
    expect(filedPeriodOf("2026-10-31", periods)).toBe("Oktober 2026");
    expect(filedPeriodOf("2026-11-01T10:00:00Z", periods)).toBeNull();
    expect(filedPeriodOf(null, periods)).toBeNull();
  });
});
