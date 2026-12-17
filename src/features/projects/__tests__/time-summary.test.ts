import { describe, expect, it } from "vitest";
import type { ProjectEntry } from "../detail";
import { groupByActivity, groupByMonth } from "../time-summary";

const entry = (date: string, description: string, minutes: number, extra: Partial<ProjectEntry> = {}): ProjectEntry => ({
  id: `${date}-${description}-${minutes}`,
  date,
  description,
  minutes,
  billable: true,
  amount: minutes * 2,
  invoice: null,
  ...extra,
});

describe("groupByMonth", () => {
  it("zählt nur abrechenbare Zeiten ohne Rechnung als offen", () => {
    const [dec, nov] = groupByMonth([
      entry("2026-12-03", "A", 60),
      entry("2026-12-01", "B", 30, { billable: false, amount: 0 }),
      entry("2026-11-20", "A", 120, { invoice: { id: "r1", number: "RE-1", draft: false } }),
      entry("2026-11-10", "A", 60, { invoice: { id: "r2", number: null, draft: true } }),
    ]);
    expect(dec).toMatchObject({ key: "2026-12", minutes: 90, openMinutes: 60, openValue: 120 });
    expect(nov).toMatchObject({ key: "2026-11", minutes: 180, openMinutes: 0, openValue: 0 });
  });
});

describe("groupByActivity", () => {
  it("fasst gleiche Beschreibungen zusammen und sortiert nach Stunden", () => {
    const groups = groupByActivity([entry("2026-12-01", "Workshop", 60), entry("2026-12-02", "workshop ", 90), entry("2026-12-03", "Konzept", 120), entry("2026-12-04", "", 15)]);
    expect(groups.map((g) => [g.title, g.minutes])).toEqual([
      ["Workshop", 150],
      ["Konzept", 120],
      ["Ohne Beschreibung", 15],
    ]);
  });

  it("legt alles ab der Grenze in eine Zeile „weitere“", () => {
    const groups = groupByActivity(["A", "B", "C", "D"].map((d, i) => entry("2026-12-01", d, 40 - i)), 3);
    expect(groups.map((g) => g.title)).toEqual(["A", "B", "2 weitere"]);
    expect(groups[2].minutes).toBe(38 + 37);
  });
});

describe("Beträge ohne Rundungsdrift", () => {
  // Die zehn Einträge eines echten Projekts: zusammen 840 Minuten = 14 h zu 100 €. Je Eintrag auf Cent gerundet
  // ergaben sie 1.400,01 €; die Summe darf erst am Ende gerundet werden.
  const minutes = [145, 195, 10, 5, 25, 105, 15, 40, 75, 225];
  const entries = minutes.map((m, i) => entry(`2026-12-${String(13 + (i % 5)).padStart(2, "0")}`, `T${i}`, m, { amount: (m / 60) * 100 }));

  it("Monat: 14 h zu 100 € sind genau 1.400 €", () => {
    expect(groupByMonth(entries)).toMatchObject([{ minutes: 840, openMinutes: 840, openValue: 1400 }]);
  });

  it("Tätigkeiten: auch die Zeile „weitere“ summiert ungerundet", () => {
    const groups = groupByActivity(entries, 3);
    // Die zwei größten einzeln, die übrigen acht (420 min) zusammen: genau 700 €, nicht 700,01 €
    expect(groups.map((g) => [g.title, g.minutes, g.openValue])).toEqual([
      ["T9", 225, 375],
      ["T1", 195, 325],
      ["8 weitere", 420, 700],
    ]);
  });
});

