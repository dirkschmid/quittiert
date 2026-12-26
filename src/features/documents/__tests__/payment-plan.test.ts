import { describe, expect, it } from "vitest";
import { parseQuoteYaml, type ParseOptions } from "@/lib/quote-yaml";
import { planLines, planProblem, planStatus, planTotals, newPlanRate, rateNet, type PaymentPlan } from "../payment-plan";

const money = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`;
const plan: PaymentPlan = {
  rates: [
    { label: "bei Auftrag", kind: "percent", value: 30, due: "" },
    { label: "nach dem Konzept", kind: "amount", value: 2000, due: "2027-02-01" },
  ],
  finalLabel: "nach Abnahme",
};

describe("Zahlungsplan", () => {
  it("rechnet Abschläge in Prozent und als Betrag, der Rest geht in die Schlussrechnung", () => {
    expect(rateNet(plan.rates[0], 10_000)).toBe(3000);
    expect(planTotals(plan, 10_000)).toEqual({ rates: [3000, 2000], down: 5000, rest: 5000 });
    expect(planLines(plan, 10_000, money)).toEqual([
      "1. Abschlag: 30 % (3.000,00 € netto) bei Auftrag",
      "2. Abschlag: 2.000,00 € netto nach dem Konzept",
      "Schlussrechnung: Rest (5.000,00 € netto) nach Abnahme",
    ]);
  });

  it("verlangt Anteile und einen Rest für die Schlussrechnung", () => {
    expect(planProblem(plan, 10_000)).toBeNull();
    expect(planProblem({ ...plan, rates: [{ ...plan.rates[0], value: 0 }] }, 10_000)).toMatch(/Anteil/);
    expect(planProblem({ ...plan, rates: [{ ...plan.rates[0], value: 100 }] }, 10_000)).toMatch(/Rest/);
  });

  it("liest den Zahlungsplan aus YAML", () => {
    const opts: ParseOptions = { rates: { stundensatz: 95, stundensatz_event: 80, stundensatz_beratung: 100, tagessatz: 800 }, paymentTermDays: 14 };
    const q = parseQuoteYaml(
      `format: 3
art: angebot
kunde: { kuerzel: VMU }
positionen:
  - { leistung: Konzept, pauschale: 10000 }
zahlungsplan:
  abschlaege:
    - { anteil: "30 %", anlass: bei Auftrag }
    - { betrag: 2000, anlass: nach dem Konzept, datum: 2027-02-01 }
  schluss: nach Abnahme
`,
      opts,
    );
    expect(q.structure.paymentPlan).toEqual(plan);
  });

  it("Stand: gestellte Abschläge, fällige ohne Rechnung, Schlussrechnung", () => {
    const down = (no: number, finalized: boolean) => ({ installmentKind: "DOWN", installmentNo: no, finalized });
    expect(planStatus(plan, [], "2027-01-15")).toEqual({ text: "0 von 2 Abschlägen gestellt", due: 0, done: false });
    // Rate 2 ab 01.02.2027 fällig; ein Entwurf zählt nicht als gestellt, aber nicht mehr als fällig
    expect(planStatus(plan, [down(1, true)], "2027-02-01")).toEqual({ text: "1 von 2 Abschlägen gestellt", due: 1, done: false });
    expect(planStatus(plan, [down(1, true), down(2, false)], "2027-02-01")).toEqual({ text: "1 von 2 Abschlägen gestellt", due: 0, done: false });
    expect(planStatus(plan, [down(1, true), down(2, true), { installmentKind: "FINAL", installmentNo: null, finalized: true }], "2027-03-01")).toEqual({ text: "Schlussrechnung gestellt", due: 0, done: true });
  });

  it("Stand: weitere Abschläge zählen extra, ohne Plan zählt jeder", () => {
    const down = (installmentNo: number) => ({ installmentKind: "DOWN", installmentNo, finalized: true });
    const two = { rates: [newPlanRate("a"), newPlanRate("b")], finalLabel: "" };
    expect(planStatus(two, [down(1), down(3)], "2026-12-26").text).toBe("1 von 2 Abschlägen gestellt, 1 weiterer");
    expect(planStatus(null, [down(1)], "2026-12-26")).toEqual({ text: "1 Abschlag gestellt", due: 0, done: false });
    expect(planStatus(null, [down(1), down(2)], "2026-12-26").text).toBe("2 Abschläge gestellt");
  });
});
