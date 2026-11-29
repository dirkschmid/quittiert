import { describe, expect, it } from "vitest";
import { berlinToday, previousMonthRange, toDateInput } from "../dates";

describe("berlinToday", () => {
  it("nimmt das Berliner Datum, auch wenn UTC noch beim Vortag ist", () => {
    expect(toDateInput(berlinToday(new Date("2026-03-31T22:30:00Z")))).toBe("2026-04-01"); // Sommerzeit, 00:30 in Berlin
    expect(toDateInput(berlinToday(new Date("2026-12-31T23:30:00Z")))).toBe("2027-01-01"); // Winterzeit, 00:30 in Berlin
    expect(toDateInput(berlinToday(new Date("2026-11-18T10:00:00Z")))).toBe("2026-11-18");
  });
});

describe("previousMonthRange", () => {
  it("liefert den ganzen Vormonat, auch über den Jahreswechsel und im Schaltjahr", () => {
    expect(previousMonthRange("2026-11-21")).toEqual({ serviceDateStart: "2026-10-01", serviceDateEnd: "2026-10-31" });
    expect(previousMonthRange("2027-01-05")).toEqual({ serviceDateStart: "2026-12-01", serviceDateEnd: "2026-12-31" });
    expect(previousMonthRange("2028-03-01")).toEqual({ serviceDateStart: "2028-02-01", serviceDateEnd: "2028-02-29" });
  });
});
