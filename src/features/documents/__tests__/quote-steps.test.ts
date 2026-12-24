import { describe, expect, it } from "vitest";
import { calculate } from "@/lib/calc";
import { formatCurrency } from "@/lib/format";
import { estimateOptions, itemAmount, quantityCommit, quantityOnBlur, quantityPatch, quoteExtras, rangeProblem, sectionAmount, sectionLabel, withSectionKinds } from "../editor/quote-steps";
import { withoutBlankItems, withoutItem } from "../editor/mobile/draft-steps";
import { complexQuote } from "../complex-quote";
import { draftItemsToCalc } from "../mappers";
import { EMPTY_STRUCTURE, newPart, newSection } from "../structure";
import { newItem } from "../types";

const money = (n: number) => formatCurrency(n).replace(/\s/g, " ");
const item = (over = {}) => ({ ...newItem("19"), title: "Beratung", unitPrice: "100,00", unitCode: "HUR", ...over });
const linesOf = (items: ReturnType<typeof item>[]) => calculate(draftItemsToCalc(items), { smallBusiness: false }).lines;
const structure = {
  ...EMPTY_STRUCTURE,
  parts: [
    {
      ...newPart("A"),
      sections: [
        { ...newSection("A1"), title: "Fest" },
        { ...newSection("A2"), title: "Tests", estimate: true },
        { ...newSection("A3"), title: "Schulung", option: true },
        { ...newSection("A4"), title: "Betreuung", cycle: "MONTH" as const },
      ],
    },
  ],
};
const [A1, A2, A3, A4] = structure.parts[0].sections;

describe("Angebot in den neuen Ansichten", () => {
  it("Spanne „5-12“ Zeichen für Zeichen getippt bleibt 5 bis 12", () => {
    let it = item({ quantity: "", estimate: true });
    let field = "";
    for (const c of "5-12") {
      field += c;
      it = { ...it, ...quantityPatch(field, it, true) };
      field = it.quantity;
    }
    expect(quantityCommit(field, it, true)).toEqual({ patch: { quantity: "5", quantityMax: "12" }, dropped: false });
    expect(quantityCommit("5–7", it, false)).toMatchObject({ patch: { quantity: "5" }, dropped: true });
    expect(quantityPatch("6", { quantityMax: "7" }, true)).toEqual({ quantity: "6", quantityMax: "7" });
    expect(quantityPatch("6", { quantityMax: "7" }, false)).toEqual({ quantity: "6", quantityMax: "" });
    expect(quantityCommit("6", { quantity: "6", quantityMax: "7" }, true).patch).toBeNull();
    expect(quantityOnBlur("5 -")).toBe("5");
    expect(rangeProblem({ quantity: "5", quantityMax: "5" })).not.toBeNull();
    expect(rangeProblem({ quantity: "5", quantityMax: "" })).toBeNull();
  });

  it("„Richtwert“ und „bis“ nur, wo sie etwas bewirken", () => {
    const [on, off] = [item({ estimate: true }), item()];
    expect(estimateOptions(false, undefined, on, [on])).toEqual({ toggle: false, range: false });
    expect(estimateOptions(true, undefined, off, [off])).toEqual({ toggle: true, range: false });
    expect(estimateOptions(true, A1, on, [on])).toEqual({ toggle: true, range: true });
    expect(estimateOptions(true, A2, on, [on])).toEqual({ toggle: false, range: true });
    expect(estimateOptions(true, A3, on, [on])).toEqual({ toggle: false, range: false });
    const flat = item({ section: "A2", unitCode: "LS", estimate: true });
    expect(estimateOptions(true, A2, flat, [flat]).range).toBe(false);
  });

  it("Fester Abschnitt mit einzelnem Richtwert: Der zählt nicht zur Summe des Abschnitts", () => {
    const mixed = [item({ section: "A1", quantity: "10" }), item({ section: "A1", quantity: "5", estimate: true })];
    expect(sectionAmount(A1, mixed, linesOf(mixed), money)).toBe("1.000,00 €");
    expect(sectionLabel(A1, mixed)).toBe("");
    const only = [item({ section: "A1", quantity: "5", quantityMax: "7", estimate: true })];
    expect(sectionAmount(A1, only, linesOf(only), money)).toBe("500,00–700,00 €");
    expect(sectionLabel(A1, only)).toBe("Richtwert");
  });

  it("Letzte Position einer Option gelöscht: Die leere Zeile ist kein Richtwert mehr", () => {
    const last = item({ section: "A3", estimate: true, quantityMax: "7" });
    expect(withoutItem([last], last)[0]).toMatchObject({ section: "", estimate: false, quantityMax: "" });
    const blank = { ...newItem("19"), section: "A3", estimate: true };
    expect(withoutBlankItems([blank, { ...blank, key: "x" }])[0].estimate).toBe(false);
  });

  it("Beträge: Spanne mit Rabatt, Pauschale bis, Takt", () => {
    const range = item({ section: "A2", estimate: true, quantity: "5", quantityMax: "7", discountPercent: "10" });
    expect(itemAmount(range, linesOf([range])[0], money)).toBe("450,00–630,00 €");
    expect(sectionAmount(A2, [range], linesOf([range]), money)).toBe("450,00–630,00 €");
    const flat = item({ section: "A2", estimate: true, unitCode: "LS" });
    expect(sectionAmount({ ...A2, amountMax: 250 }, [flat], linesOf([flat]), money)).toBe("100,00–250,00 €");
    expect(itemAmount(flat, linesOf([flat])[0], money, { ...A2, amountMax: 250 }, [flat])).toBe("100,00–250,00 €");
    const monthly = item({ section: "A4", estimate: true });
    expect(sectionAmount(A4, [monthly], linesOf([monthly]), money)).toBe("100,00 € pro Monat");
    expect(sectionAmount(A1, [], [], money)).toBe("0,00 €");
  });

  it("Neben der Summe: Richtwerte zusammen, Optionen und Laufendes einzeln, nichts doppelt", () => {
    const { structure: s, lines } = complexQuote(100);
    const items = lines.map((l) => item({ section: l.section, quantity: String(l.quantity), quantityMax: l.quantityMax ? String(l.quantityMax) : "", unitCode: l.unitCode, unitPrice: String(l.unitPrice), estimate: !!l.estimate }));
    expect(quoteExtras(s, items, linesOf(items), money)).toEqual([
      { label: "Richtwerte, unverbindlich", value: "800,00–1.200,00 €" },
      { label: "Option: C1 Schulung des Fachamts", value: "900,00 €" },
      { label: "Laufend: C2 Betreuung", value: "350,00 € pro Monat" },
    ]);
    const free = item({ estimate: true });
    expect(quoteExtras(null, [free], linesOf([free]), money)).toEqual([{ label: "Richtwerte, unverbindlich", value: "100,00 €" }]);
  });

  it("Neue und verschobene Positionen übernehmen die Art des Abschnitts, andere bleiben unberührt", () => {
    const [a, b] = [item({ section: "A1" }), item({ section: "A2", estimate: true, quantityMax: "7" })];
    const own = item({ section: "A1", estimate: true });
    const fresh = item({ section: "A3" });
    const next = withSectionKinds([a, b, own], [{ ...a, section: "A3" }, { ...b, section: "A1" }, own, fresh], structure);
    expect(next.map((x) => [x.estimate, x.quantityMax])).toEqual([[true, ""], [false, ""], [true, ""], [true, ""]]);
    expect(next[2]).toBe(own);
    // Zurückgeholt in einen festen Abschnitt: Der eigene Richtwert bleibt
    expect(withSectionKinds([], [own], structure)[0]).toBe(own);
    // Aus einem Abschnitt heraus: Es ändert sich nichts still an der Summe
    expect(withSectionKinds([b], [{ ...b, section: "" }], structure)[0].estimate).toBe(true);
  });
});
