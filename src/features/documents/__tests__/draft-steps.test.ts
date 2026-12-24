import { describe, expect, it } from "vitest";
import { itemSummary, requirementView, stepQuantity, withItemAt, withItemStep, withNewItem, withoutBlankItems, withoutItem, withRestoredItem, withSection, withTaxRate } from "../editor/mobile/draft-steps";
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

  it("Ziehen: nach unten hinter das Ziel, nach oben davor, in einen anderen Abschnitt davor", () => {
    const [a, b, c, d] = [item({ section: "A1" }), item({ section: "A1" }), item({ section: "A1" }), item({ section: "A2" })];
    const keys = (items: { key: string }[]) => items.map((i) => i.key);
    expect(keys(withItemAt([a, b, c, d], a.key, c.key))).toEqual(keys([b, c, a, d]));
    expect(keys(withItemAt([a, b, c, d], c.key, a.key))).toEqual(keys([c, a, b, d]));
    const moved = withItemAt([a, b, c, d], a.key, d.key);
    expect(keys(moved)).toEqual(keys([b, c, a, d]));
    expect(moved[2].section).toBe("A2");
  });

  it("Pfeile: am Rand geht es in den Nachbarabschnitt, auch in einen leeren", () => {
    const [frei, a, b] = [item(), item({ section: "A1" }), item({ section: "A3" })];
    const order = ["", "A1", "A2", "A3"];
    expect(withItemStep([frei, a, b], a.key, 1, order).find((i) => i.key === a.key)?.section).toBe("A2");
    expect(withItemStep([frei, a, b], a.key, -1, order).map((i) => [i.key, i.section])).toEqual([[frei.key, ""], [a.key, ""], [b.key, "A3"]]);
    expect(withItemStep([frei, a, b], frei.key, -1, order)).toEqual([frei, a, b]);
    expect(withItemStep([a, { ...b, section: "A1" }], a.key, 1).map((i) => i.key)).toEqual([b.key, a.key]);
  });

  it("die leere letzte Zeile hält keinen Abschnitt besetzt und zieht beim Anlegen um", () => {
    const blank = { ...newItem("19"), section: "A1" };
    expect(withoutBlankItems([blank])[0].section).toBe("");
    expect(withoutItem([item({ section: "A1" })], item())).toHaveLength(1);
    const next = withNewItem(withoutBlankItems([blank]), { ...opts, section: "A2" });
    expect(next.items).toEqual([{ ...blank, section: "A2" }]);
  });

  it("Rückgängig nach dem Entfernen des Abschnitts: Position steht ohne Abschnitt", () => {
    const [a, b] = [item({ section: "A2" }), item()];
    expect(withRestoredItem([b], a, 1, ["", "A1"])[1].section).toBe("");
    expect(withRestoredItem([b], a, 1, ["", "A2"])[1].section).toBe("A2");
  });

  it("USt.-Satz und Steuerart passen zusammen", () => {
    expect(withTaxRate("0")).toEqual({ taxRate: "0", taxCategory: "E" });
    expect(withTaxRate("19")).toEqual({ taxRate: "19", taxCategory: "S" });
  });

  it("die letzte Position wird beim Entfernen geleert und behält ihre Steuerart", () => {
    const a = item({ taxRate: "0", taxCategory: "AE" as const, receiptId: "r1" });
    expect(withoutItem([a], a)).toMatchObject([{ key: a.key, title: "", unitPrice: "", receiptId: undefined, taxCategory: "AE" }]);
    expect(withoutItem([a, item()], a)).toHaveLength(1);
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
