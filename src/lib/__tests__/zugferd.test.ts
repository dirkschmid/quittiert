import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseEInvoice } from "../einvoice";
import { generateXRechnung, type XRechnungInput } from "../xrechnung";
import { validateXRechnungXml } from "../xrechnung-validator";
import { FACTURX_EN16931_GUIDELINE, generateFacturX } from "../zugferd";

const seller: XRechnungInput["seller"] = {
  name: "Muster Digital GmbH", street: "Friedrichstraße 123", zip: "10117", city: "Berlin", countryCode: "DE",
  vatId: "DE123456789", taxNumber: "30/123/45678", email: "rechnung@muster-digital.example", phone: "+49 30 1234567",
  contactName: "Max Mustermann", legalForm: "GmbH", registerCourt: "Amtsgericht Charlottenburg", registerNumber: "HRB 123456 B",
  iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX", accountHolder: "Muster Digital GmbH",
};

const input: XRechnungInput = {
  number: "RE-2026-0001", issueDate: "2026-11-11", dueDate: "2026-11-25",
  serviceDateStart: "2026-11-02", serviceDateEnd: "2026-11-10",
  purchaseOrderReference: "BEST-4711", salesOrderReference: "AN-2026-0003", paymentTermsText: "Zahlbar bis 25.11.2026 ohne Abzug.",
  seller,
  buyer: { name: "Beispiel AG", street: "Hauptstraße 5", zip: "80331", city: "München", countryCode: "DE", email: "buchhaltung@beispiel.example", vatId: "DE987654321", customerNumber: "K-1001", contact: "z. Hd. Erika Muster" },
  items: [
    { articleNumber: "UX-WS", title: "Workshop & <Konzeption>", description: "Mehrzeilig\nmit Umlauten äöüß", quantity: 8, unitCode: "HUR", unitPrice: 120, discountPercent: 0, taxRate: 19, taxCategory: "S" },
    { title: "Webdesign", quantity: 1, unitCode: "C62", unitPrice: 3200, discountPercent: 10, taxRate: 19, taxCategory: "S" },
    { title: "Kaffee", quantity: 2.5, unitCode: "KGM", unitPrice: 18.333, discountPercent: 3, taxRate: 7, taxCategory: "S" },
  ],
};

/** Fehler des syntaxunabhängigen Prüfers, ohne die XRechnung-Kennung (ZUGFeRD trägt die Kennung des Profils EN 16931) */
const errors = (xml: string, opts: { smallBusiness?: boolean } = {}) =>
  validateXRechnungXml(xml, opts).issues.filter((i) => i.level === "error" && i.rule !== "BR-DE-21");

const xsd = process.env.CII_XSD;
const validateXsd = (xml: string) => {
  const file = join(mkdtempSync(join(tmpdir(), "fx-")), "factur-x.xml");
  writeFileSync(file, xml);
  execFileSync("xmllint", ["--noout", "--schema", xsd!, file], { stdio: "pipe" });
};

describe("ZUGFeRD (CII, Profil EN 16931)", () => {
  const xml = generateFacturX(input);
  const e = parseEInvoice(xml);
  const ubl = parseEInvoice(generateXRechnung(input));

  it("ist eine CII-Rechnung mit der Kennung des Profils EN 16931", () => {
    expect(e.syntax).toBe("CII");
    expect(e.customizationId).toBe(FACTURX_EN16931_GUIDELINE);
    expect(xml).toContain("Workshop &amp; &lt;Konzeption&gt;");
  });

  it("enthält dieselben Daten und Beträge wie die XRechnung", () => {
    const pick = (x: ReturnType<typeof parseEInvoice>) => ({
      number: x.number, issueDate: x.issueDate, dueDate: x.dueDate, typeCode: x.typeCode, currency: x.currency, buyerReference: x.buyerReference,
      seller: x.seller, buyer: x.buyer,
      // Der Leser rundet CII-Preise auf Cent (für Belege); in der Datei steht der genaue Preis, siehe unten
      lines: x.lines.map((l) => ({ ...l, unitPrice: Math.round(l.unitPrice * 100) / 100 })), totals: x.totals, taxes: x.taxes, payment: x.payment,
    });
    expect(pick(e)).toEqual(pick(ubl));
    expect(xml).toContain("<ram:ChargeAmount>18.333</ram:ChargeAmount>");
  });

  it("besteht den Prüfer ohne Fehler, auch als Kleinunternehmer, mit Reverse Charge und als Storno", () => {
    expect(errors(xml)).toEqual([]);
    expect(errors(generateFacturX({ ...input, seller: { ...seller, isSmallBusiness: true } }), { smallBusiness: true })).toEqual([]);
    const rc = generateFacturX({ ...input, buyer: { ...input.buyer, countryCode: "AT", vatId: "ATU12345678" }, items: [{ title: "Beratung", quantity: 2, unitCode: "HUR", unitPrice: 100, discountPercent: 0, taxRate: 0, taxCategory: "AE" }] });
    expect(errors(rc)).toEqual([]);
    expect(rc).toContain("<ram:ExemptionReasonCode>VATEX-EU-AE</ram:ExemptionReasonCode>");
    const storno = generateFacturX({ ...input, typeCode: "384", precedingInvoice: { number: "RE-2026-0001", issueDate: "2026-11-11" }, dueDate: null, items: input.items.map((i) => ({ ...i, quantity: -i.quantity })) });
    expect(errors(storno)).toEqual([]);
    expect(parseEInvoice(storno).totals.payable).toBe(-e.totals.payable);
  });

  it("BR-CO-26: ohne USt-IdNr. und Register steht die Steuernummer als Verkäuferkennung (BT-29), in ZUGFeRD und XRechnung", () => {
    const ku = { ...input, seller: { ...seller, isSmallBusiness: true, vatId: null, registerNumber: null, registerCourt: null, legalForm: null } };
    const cii = generateFacturX(ku);
    expect(cii).toMatch(/<ram:SellerTradeParty>\s*<ram:ID>30\/123\/45678<\/ram:ID>/);
    expect(errors(cii, { smallBusiness: true })).toEqual([]);
    const ubl = generateXRechnung(ku);
    expect(ubl).toMatch(/<cac:AccountingSupplierParty>\s*<cac:Party>[\s\S]*?<cac:PartyIdentification>\s*<cbc:ID>30\/123\/45678<\/cbc:ID>/);
    expect(validateXRechnungXml(ubl, { smallBusiness: true }).issues.filter((i) => i.rule === "BR-CO-26")).toEqual([]);
    // Mit USt-IdNr. bleibt die Kennung weg
    expect(generateFacturX(input)).not.toMatch(/<ram:SellerTradeParty>\s*<ram:ID>/);
  });

  it("Leistungsdatum statt Zeitraum, wenn Beginn und Ende gleich sind", () => {
    const day = generateFacturX({ ...input, serviceDateEnd: input.serviceDateStart });
    expect(day).toContain("<ram:ActualDeliverySupplyChainEvent>");
    expect(day).not.toContain("<ram:BillingSpecifiedPeriod>");
  });

  it.skipIf(!xsd)("validiert gegen das Factur-X-XSD EN 16931 (wenn CII_XSD gesetzt)", () => {
    validateXsd(xml);
    validateXsd(generateFacturX({ ...input, seller: { ...seller, isSmallBusiness: true } }));
    validateXsd(generateFacturX({ ...input, seller: { ...seller, isSmallBusiness: true, vatId: null, registerNumber: null } }));
    validateXsd(generateFacturX({ ...input, typeCode: "384", precedingInvoice: { number: "RE-2026-0001", issueDate: "2026-11-11" }, dueDate: null, serviceDateEnd: input.serviceDateStart }));
  });
});
