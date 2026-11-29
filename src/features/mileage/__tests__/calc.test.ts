import { describe, expect, it } from "vitest";
import { DEFAULT_RATE_PER_KM, mileageReceiptNumber, mileageTotal, tripSchema } from "../calc";

const valid = { date: "2026-11-18", startLocation: "Büro", endLocation: "Kunde", purpose: "Workshop bei Muster GmbH", kilometers: "42,5", ratePerKm: "0,30" };

describe("Kilometerpauschale", () => {
  it("Standardsatz 0,30 € je km", () => {
    expect(DEFAULT_RATE_PER_KM).toBe(0.3);
  });

  it("Betrag = km × Satz, auf Cent gerundet", () => {
    expect(mileageTotal(42.5, 0.3)).toBe(12.75);
    expect(mileageTotal(123.4, 0.3)).toBe(37.02);
    expect(mileageTotal(0.1, 0.3)).toBe(0.03);
    expect(mileageTotal(1, 0.35)).toBe(0.35);
  });

  it("liest deutsche Zahlen und prüft Plausibilität", () => {
    const ok = tripSchema.parse(valid);
    expect(ok.kilometers).toBe(42.5);
    expect(ok.ratePerKm).toBe(0.3);
    expect(tripSchema.parse({ ...valid, kilometers: "1.234,5" }).kilometers).toBe(1234.5);
    expect(tripSchema.safeParse({ ...valid, kilometers: "0" }).success).toBe(false);
    expect(tripSchema.safeParse({ ...valid, kilometers: "abc" }).success).toBe(false);
    expect(tripSchema.safeParse({ ...valid, kilometers: "12,25" }).success).toBe(false); // höchstens 1 Nachkommastelle
    expect(tripSchema.safeParse({ ...valid, ratePerKm: "3" }).success).toBe(false);
    expect(tripSchema.safeParse({ ...valid, purpose: "" }).success).toBe(false);
    expect(tripSchema.safeParse({ ...valid, date: "18.11.2026" }).success).toBe(false);
  });

  it("Eigenbeleg-Nummer je Jahr vierstellig", () => {
    expect(mileageReceiptNumber(2026, 1)).toBe("EB-2026-0001");
    expect(mileageReceiptNumber(2026, 123)).toBe("EB-2026-0123");
  });
});
