import { describe, expect, it } from "vitest";
import { forecastSmallBusiness, type SmallBusinessBasis } from "../small-business-guard";

const basis = (p: Partial<SmallBusinessBasis> = {}): SmallBusinessBasis => ({ year: 2026, received: 50_000, open: 10_000, priorYear: 20_000, ...p });

describe("Kleinunternehmer-Grenze beim Festschreiben", () => {
  it("zählt vorsichtig: eingegangen + offen + diese Rechnung", () => {
    const f = forecastSmallBusiness(basis(), 5_000, 2026)!;
    expect(f.total).toBe(65_000);
    expect(f.state).toBe("ok");
  });

  it("ab 80.000 € ruhiger Hinweis, genau 100.000 € ist noch erlaubt", () => {
    expect(forecastSmallBusiness(basis(), 19_999.99, 2026)!.state).toBe("ok");
    expect(forecastSmallBusiness(basis(), 20_000, 2026)!.state).toBe("near");
    expect(forecastSmallBusiness(basis(), 40_000, 2026)!.state).toBe("near");
  });

  it("über 100.000 € klare Warnung, auch wenn erst die offenen Rechnungen die Grenze reißen", () => {
    const f = forecastSmallBusiness(basis({ received: 30_000, open: 69_000 }), 1_500, 2026)!;
    expect(f.total).toBe(100_500);
    expect(f).toMatchObject({ state: "over", reason: "current" });
  });

  it("Vorjahr über 25.000 €: im ganzen Jahr keine Kleinunternehmerregelung, egal wie klein die Rechnung", () => {
    expect(forecastSmallBusiness(basis({ priorYear: 25_000.01, received: 0, open: 0 }), 100, 2026)).toMatchObject({ state: "over", reason: "prior" });
    expect(forecastSmallBusiness(basis({ priorYear: 25_000, received: 0, open: 0 }), 100, 2026)!.state).toBe("ok");
  });

  it("Rechnung in einem anderen Jahr: keine Prognose (Zahlen passen nicht)", () => {
    expect(forecastSmallBusiness(basis(), 5_000, 2027)).toBeNull();
  });

  it("negative Beträge zählen nicht (Gutschrift im Entwurf)", () => {
    expect(forecastSmallBusiness(basis(), -500, 2026)!.invoice).toBe(0);
  });
});
