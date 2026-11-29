import { describe, expect, it } from "vitest";
import { monthPeriod, quarterPeriod, vatDueDate } from "../periods";

describe("Fälligkeit der Voranmeldung", () => {
  it("am 10. des Folgemonats", () => {
    expect(vatDueDate(monthPeriod(2026, 0))).toBe("2026-02-10");
    expect(vatDueDate(monthPeriod(2026, 11))).toBe("2027-01-10");
    expect(vatDueDate(quarterPeriod(2026, 4))).toBe("2027-01-10");
  });

  it("mit Dauerfristverlängerung einen Monat später, auch über den Jahreswechsel", () => {
    expect(vatDueDate(monthPeriod(2026, 0), true)).toBe("2026-03-10");
    expect(vatDueDate(monthPeriod(2026, 10), true)).toBe("2027-01-10");
    expect(vatDueDate(monthPeriod(2026, 11), true)).toBe("2027-02-10");
    expect(vatDueDate(quarterPeriod(2026, 4), true)).toBe("2027-02-10");
  });
});
