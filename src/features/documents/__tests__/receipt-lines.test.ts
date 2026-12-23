import { describe, expect, it } from "vitest";
import { addReceiptItem, receiptToItem, swapReceiptLanguage } from "../receipt-lines";
import { newItem } from "../types";

const bahn = { id: "r1", supplierName: "DB Fernverkehr AG", receiptNumber: "4711", date: "2027-01-12", account: "4673", net: 100, gross: 107 };
const opts = { items: [], smallBusiness: false, reverseCharge: false, language: "DE" as const };

describe("Beleg als Rechnungsposition", () => {
  it("netto mit dem Steuersatz der Leistung, nicht mit dem des Belegs", () => {
    expect(receiptToItem(bahn, opts)).toMatchObject({ title: "Fahrtkosten", description: "DB Fernverkehr AG, Beleg 4711 vom 12.01.2027", unitPrice: "100,00", taxRate: "19", taxCategory: "S", receiptId: "r1" });
    const seven = { ...newItem("7"), title: "Lizenz" };
    expect(receiptToItem(bahn, { ...opts, items: [seven, newItem("19")] }).taxRate).toBe("7");
  });
  it("Kleinunternehmer brutto ohne Umsatzsteuer, Reverse Charge netto mit AE", () => {
    expect(receiptToItem(bahn, { ...opts, smallBusiness: true })).toMatchObject({ unitPrice: "107,00", taxRate: "0", taxCategory: "E" });
    expect(receiptToItem(bahn, { ...opts, reverseCharge: true })).toMatchObject({ unitPrice: "100,00", taxRate: "0", taxCategory: "AE" });
  });
  it("Eigenbeleg und fehlende Angaben ergeben sauberen Text", () => {
    expect(receiptToItem({ ...bahn, supplierName: "Eigenbeleg Fahrtkosten", receiptNumber: "EB-2027-0001" }, opts).description).toBe("Beleg EB-2027-0001 vom 12.01.2027");
    expect(receiptToItem({ ...bahn, supplierName: null, receiptNumber: null, date: "", account: null }, opts)).toMatchObject({ title: "Auslagen", description: "" });
  });
  it("ersetzt die leere Zeile und wechselt nur unveränderte Texte in die andere Sprache", () => {
    const item = receiptToItem(bahn, opts);
    expect(addReceiptItem([newItem()], item)).toEqual([item]);
    const [en, own] = swapReceiptLanguage([item, { ...item, title: "Fahrt nach Köln" }], [bahn], "DE", "EN");
    expect(en.title).toBe("Travel expenses");
    expect(en.description).toContain("receipt 4711 of");
    expect(own.title).toBe("Fahrt nach Köln");
  });
});
