import { describe, expect, it } from "vitest";
import { alreadyCovered } from "../bank-import/overlap";

const e = (date: string, amount: number, accountIban: string | null = null) => ({ date, amount, accountIban });

describe("alreadyCovered", () => {
  it("gleicher Betrag, bis drei Tage Abstand; anderes Konto oder später zählt nicht", () => {
    const list = [e("2026-11-05", 200), e("2026-11-10", 200), e("2026-11-03", -70, "DE1")];
    expect([...alreadyCovered(list, [e("2026-11-03", 200), e("2026-11-03", -70, "DE2")])]).toEqual([list[0]]);
  });

  it("eine vorhandene Buchung deckt nur eine neue ab, die nächstgelegene", () => {
    const near = e("2026-11-15", -9.99);
    const list = [e("2026-11-13", -9.99), near, e("2026-11-17", -9.99)];
    expect([...alreadyCovered(list, [e("2026-11-15", -9.99)])]).toEqual([near]);
  });
});
