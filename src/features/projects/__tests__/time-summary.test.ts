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
