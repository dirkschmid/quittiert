import { describe, expect, it } from "vitest";
import { create } from "xmlbuilder2";
import { parseEInvoice } from "../einvoice";
import { generateXRechnung, type XRechnungInput } from "../xrechnung";
import { validateXRechnungXml } from "../xrechnung-validator";

/** XRechnung-Generator: gültiges XML, Steuerkategorie S/E, Typcode 384 – jeweils mit dem Strukturvalidator gegengeprüft. */
const input: XRechnungInput = {
  number: "RE-ABC-261112-001", issueDate: "2026-11-12", dueDate: "2026-11-26", serviceDateStart: "2026-11-01",
  seller: { name: "Muster GmbH", street: "Weg 1", zip: "10115", city: "Berlin", countryCode: "DE", vatId: "DE123456789", taxNumber: "30/123/45678", email: "r@muster.de", phone: "+49 30 1", contactName: "Max", iban: "DE89370400440532013000" },
  buyer: { name: "Kunde AG", street: "Weg 2", zip: "20095", city: "Hamburg", countryCode: "DE", email: "ap@kunde.de" },
  buyerReference: "PO-1",
  items: [{ title: "Beratung", quantity: 10, unitCode: "HUR", unitPrice: 100, discountPercent: 0, taxRate: 19, taxCategory: "S" }],
};

describe("XRechnung-Codes", () => {
  it("erzeugt wohlgeformtes XML, das sich wieder einlesen lässt", () => {
    const xml = generateXRechnung(input);
    expect(() => create(xml)).not.toThrow();
    expect(parseEInvoice(xml).number).toBe("RE-ABC-261112-001");
    expect(validateXRechnungXml(xml).errors).toBe(0);
  });

  it("19 %: Kategorie S mit 19 % und 190 € Steuer", () => {
    const e = parseEInvoice(generateXRechnung(input));
    expect(e.taxes).toEqual([{ category: "S", rate: 19, base: 1000, tax: 190, exemptionReason: "" }]);
    expect(e.lines[0].taxCategory).toBe("S");
    expect(e.totals.gross).toBe(1190);
  });

  it("Kleinunternehmer: Kategorie E, 0 %, Befreiungsgrund § 19 UStG", () => {
    const xml = generateXRechnung({ ...input, seller: { ...input.seller, isSmallBusiness: true } });
    const e = parseEInvoice(xml);
    expect(e.taxes.map((t) => [t.category, t.rate, t.tax])).toEqual([["E", 0, 0]]);
    expect(e.taxes[0].exemptionReason).toMatch(/§ 19 UStG/);
    expect(e.lines.every((l) => l.taxCategory === "E")).toBe(true);
    expect(validateXRechnungXml(xml, { smallBusiness: true }).errors).toBe(0);
  });

  it("Storno: Typcode 384 mit Bezug auf die Originalrechnung und negativen Beträgen", () => {
    const xml = generateXRechnung({ ...input, number: "ST-ABC-261112-001", typeCode: "384", precedingInvoice: { number: "RE-ABC-261112-001", issueDate: "2026-11-12" }, dueDate: null, items: input.items.map((i) => ({ ...i, quantity: -i.quantity })) });
    const e = parseEInvoice(xml);
    expect(e.typeCode).toBe("384");
    expect(e.precedingInvoice).toBe("RE-ABC-261112-001");
    expect(e.totals.gross).toBe(-1190);
    expect(validateXRechnungXml(xml).errors).toBe(0);
  });
});
