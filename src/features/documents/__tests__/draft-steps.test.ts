import { describe, expect, it } from "vitest";
import { itemSummary, requirementView, stepQuantity, withNewItem, withoutBlankItems, withRestoredItem, withSection } from "../editor/mobile/draft-steps";
import { parseDecimal } from "@/lib/calc";
import { formatOnBlur } from "../editor/items-table";
import { newItem } from "../types";

const item = (over = {}) => ({ ...newItem("19"), title: "Beratung", unitPrice: "100,00", ...over });
const opts = { smallBusiness: false, reverseCharge: false };

describe("Handy-Editor: Schritte am Entwurf", () => {
  it("Menge: Tage in halben Schritten, nie von selbst unter null, deutsche Zahlen bleiben", () => {
    expect(stepQuantity({ quantity: "1", unitCode: "DAY" }, -1)).toBe("0,5");
    expect(stepQuantity({ quantity: "2,25", unitCode: "HUR" }, 1)).toBe("3,25");
    expect(stepQuantity({ quantity: "0,5", unitCode: "HUR" }, -1)).toBe("0");
    expect(stepQuantity({ quantity: "-2", unitCode: "C62" }, 1)).toBe("-1");
  });

  it("Mengen ab 1000 überleben Plus, Minus und das Verlassen des Felds", () => {
    expect(parseDecimal(stepQuantity({ quantity: "999", unitCode: "KMT" }, 1))).toBe(1000);
    expect(parseDecimal(formatOnBlur("1500", 0))).toBe(1500);
    expect(formatOnBlur("1500", 2)).toBe("1.500,00");
  });

  it("Rückgängig holt nur die entfernte Position zurück", () => {
    const [a, b, neu] = [item(), item(), item({ receiptId: "r1" })];
    expect(withRestoredItem([b, neu], a, 0)).toEqual([a, b, neu]);
    // Einzige Position: Die geleerte Zeile gleicher Kennung wird ersetzt
    expect(withRestoredItem([{ ...a, title: "", unitPrice: "" }], a, 0)).toEqual([a]);
  });

  it("neue Position nutzt eine leere Zeile weiter", () => {
    const blank = newItem("19");
    expect(withNewItem([blank], opts)).toEqual({ items: [blank], key: blank.key });
  });

  it("„Nächste“ steht hinter der Position und in ihrem Abschnitt, der Steuersatz wird nicht geerbt", () => {
    const [a, b] = [item({ section: "A1", taxRate: "7", unitCode: "HUR" }), item({ section: "A2" })];
    const { items, key } = withNewItem([a, b], { ...opts, after: a.key });
    expect(items.map((i) => i.key)).toEqual([a.key, key, b.key]);
    expect(items[1]).toMatchObject({ section: "A1", unitCode: "HUR", taxRate: "19" });
    expect(withNewItem([a], opts).items[1].unitCode).toBe("C62");
    expect(withNewItem([a], { ...opts, reverseCharge: true }).items[1]).toMatchObject({ taxRate: "0", taxCategory: "AE", section: "" });
  });

  it("Position direkt in einem Abschnitt, auch in einem leeren", () => {
    const a = item({ section: "A1", unitCode: "HUR" });
    expect(withNewItem([a], { ...opts, section: "A1" }).items[1]).toMatchObject({ section: "A1", unitCode: "HUR" });
    expect(withNewItem([a], { ...opts, section: "A2" }).items[1]).toMatchObject({ section: "A2", unitCode: "C62" });
  });

  it("Verschieben hängt ans Ende des Abschnitts und lässt Menge und Preis stehen", () => {
    const [a, b, c] = [item({ section: "A1", quantity: "3" }), item({ section: "A2" }), item({ section: "" })];
    expect(withSection([a, b, c], a.key, "A2")).toEqual([b, { ...a, section: "A2" }, c]);
    expect(withSection([a, b, c], a.key, "A3")).toEqual([b, c, { ...a, section: "A3" }]);
    expect(withSection([a, b, c], a.key, "A1")).toEqual([a, b, c]);
  });

  it("leere Zeilen verschwinden, die letzte bleibt", () => {
    const [a, blank] = [item(), newItem("19")];
    expect(withoutBlankItems([a, blank])).toEqual([a]);
    expect(withoutBlankItems([blank])).toEqual([blank]);
    expect(withoutBlankItems([item({ title: "", unitPrice: "", receiptId: "r1" })])).toHaveLength(1);
  });

  it("Unterzeile nennt Menge, Preis und Rabatt", () => {
    const c = (n: number) => `${n} €`;
    expect(itemSummary(item({ quantity: "3", unitCode: "HUR", discountPercent: "10" }), c)).toBe("3 Std. × 100 €, 10 % Rabatt");
  });

  it("fehlende Punkte führen zur passenden Seite", () => {
    const items = [item(), item()];
    expect(requirementView({ field: "items", message: "Position 2: Menge fehlt." }, items)).toEqual({ page: "item", key: items[1].key, back: "check" });
    expect(requirementView({ field: "dueDate", message: "" }, items)?.page).toBe("dates");
    const mixed = [item(), item({ taxRate: "0", taxCategory: "E" as const })];
    expect(requirementView({ field: "taxExemptionReason", message: "Steuerfreie Positionen …" }, mixed)).toMatchObject({ key: mixed[1].key });
    expect(requirementView({ field: "seller", message: "" }, items)).toBeNull();
  });
});
