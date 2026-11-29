import { describe, expect, it } from "vitest";
import { allocateHours, exceededWeeks, isoWeek, itemHours, limitState, minWeeksFor, mondayOf, weeklyLoads } from "../weekly-hours";

describe("itemHours", () => {
  it("zählt Stunden und Tage, sonst nichts", () => {
    expect(itemHours("HUR", 2.5)).toBe(2.5);
    expect(itemHours("DAY", 1)).toBe(8);
    expect(itemHours("C62", 5)).toBe(0);
    expect(itemHours("LS", 1)).toBe(0);
  });
  it("zählt negative Mengen (Storno) mit", () => {
    expect(itemHours("HUR", -4)).toBe(-4);
  });
});

describe("mondayOf / isoWeek", () => {
  it("findet den Montag", () => {
    expect(mondayOf("2026-11-14")).toBe("2026-11-09"); // Samstag
    expect(mondayOf("2026-11-09")).toBe("2026-11-09");
    expect(mondayOf("2026-11-15")).toBe("2026-11-09"); // Sonntag
  });
  it("rechnet Kalenderwochen", () => {
    expect(isoWeek("2026-11-14")).toBe(46);
    expect(isoWeek("2026-01-01")).toBe(1);
  });
});

describe("allocateHours", () => {
  it("legt einen Tag komplett in seine Woche", () => {
    expect([...allocateHours(5, "2026-11-12", "2026-11-12")]).toEqual([["2026-11-09", 5]]);
  });
  it("verteilt nach Kalendertagen auf die Wochen", () => {
    // Fr 6.11. bis Mo 9.11. = 4 Tage, davon 3 in KW 45, 1 in KW 46 → 12 h: 9 und 3
    const m = allocateHours(12, "2026-11-06", "2026-11-09");
    expect(m.get("2026-11-02")).toBeCloseTo(9);
    expect(m.get("2026-11-09")).toBeCloseTo(3);
  });
  it("streckt 24 h über vier Wochen auf 6 h pro Woche", () => {
    const m = allocateHours(24, "2026-11-02", "2026-11-29");
    expect([...m.values()].map((v) => Math.round(v * 100) / 100)).toEqual([6, 6, 6, 6]);
  });
  it("behandelt ein Ende vor dem Start wie einen einzelnen Tag", () => {
    expect([...allocateHours(3, "2026-11-12", "2026-11-01")]).toEqual([["2026-11-09", 3]]);
  });
});

describe("weeklyLoads", () => {
  it("addiert Quellen und nimmt das Rechnungsdatum ohne Leistungszeitraum", () => {
    const loads = weeklyLoads([
      { hours: 3, start: "2026-11-10", end: "2026-11-10", fallback: "2026-11-14" },
      { hours: 2, start: null, end: null, fallback: "2026-11-13" },
      { hours: -1, start: "2026-11-11", end: null, fallback: "2026-11-14" },
    ]);
    expect(loads).toEqual({ "2026-11-09": 4 });
  });
});

describe("limitState", () => {
  it("ok unter 75 %, near ab 75 %, genau am Limit noch nicht über", () => {
    expect(limitState(5, 8).level).toBe("ok");
    expect(limitState(6, 8).level).toBe("near");
    expect(limitState(8, 8).level).toBe("near");
    expect(limitState(8.01, 8).level).toBe("over");
  });
  it("nennt die Restzeit", () => {
    expect(limitState(5.5, 8).remaining).toBe(2.5);
  });
});

describe("exceededWeeks", () => {
  it("meldet nur Wochen, die der Beitrag berührt und die das Limit sprengen", () => {
    const base = { "2026-11-02": 20, "2026-11-09": 6 };
    const own = new Map([["2026-11-09", 3]]);
    expect(exceededWeeks(base, own, 8)).toEqual([{ week: "2026-11-09", hours: 9, over: 1 }]);
  });
  it("schweigt, wenn es passt", () => {
    expect(exceededWeeks({ "2026-11-09": 4 }, new Map([["2026-11-09", 4]]), 8)).toEqual([]);
  });
});

describe("minWeeksFor", () => {
  it("rundet auf volle Wochen", () => {
    expect(minWeeksFor(8, 8)).toBe(1);
    expect(minWeeksFor(8.5, 8)).toBe(2);
    expect(minWeeksFor(24, 8)).toBe(3);
  });
});
