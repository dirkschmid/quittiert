import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "vitest";
import { create } from "xmlbuilder2";
import { buyerReferenceOf, generateXRechnung, type XRechnungInput } from "../xrechnung";
import { checkXRechnung, hasBlockingErrors } from "../xrechnung-check";

const seller: XRechnungInput["seller"] = {
  name: "Muster Digital GmbH", street: "Friedrichstraße 123", zip: "10117", city: "Berlin", countryCode: "DE",
  vatId: "DE123456789", taxNumber: "30/123/45678", email: "rechnung@muster-digital.example", phone: "+49 30 1234567",
  contactName: "Max Mustermann", legalForm: "GmbH", registerCourt: "Amtsgericht Charlottenburg", registerNumber: "HRB 123456 B",
  iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX", accountHolder: "Muster Digital GmbH",
};

const input: XRechnungInput = {
  number: "RE-2026-0001", issueDate: "2026-11-11", dueDate: "2026-11-25",
  serviceDateStart: "2026-11-02", serviceDateEnd: "2026-11-10",
  purchaseOrderReference: "BEST-4711", salesOrderReference: "AN-2026-0003",
  seller,
  buyer: { name: "Stadtverwaltung Musterstadt", street: "Rathausplatz 1", zip: "12345", city: "Musterstadt", countryCode: "DE", leitwegId: "14713000-12345-84", email: "einkauf@leipzig.de" },
  items: [
    { articleNumber: "UX-WS", title: "Workshop & <Konzeption>", description: "Mehrzeilig\nmit Umlauten äöüß und „Anführungszeichen“", quantity: 8, unitCode: "HUR", unitPrice: 120, discountPercent: 0, taxRate: 19, taxCategory: "S" },
    { title: "Webdesign", quantity: 1, unitCode: "C62", unitPrice: 3200, discountPercent: 10, taxRate: 19, taxCategory: "S" },
    { title: "Kaffee", quantity: 2.5, unitCode: "KGM", unitPrice: 18.333, discountPercent: 3, taxRate: 7, taxCategory: "S" },
    { title: "Wasser", quantity: 12, unitCode: "LTR", unitPrice: 0.335, discountPercent: 0, taxRate: 7, taxCategory: "S" },
  ],
};

const all = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<cbc:${tag}[^>]*>([^<]*)</cbc:${tag}>`, "g"))].map((m) => m[1]);
const one = (xml: string, tag: string) => all(xml, tag)[0];
const num = (s: string) => Number(s);
const block = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<cac:${tag}>([\\s\\S]*?)</cac:${tag}>`, "g"))].map((m) => m[1]);

describe("XRechnung-Generator", () => {
  const xml = generateXRechnung(input);

  it("ist wohlgeformtes XML (Round-Trip-Parse)", () => {
    const parsed = create(xml);
    assert.ok(parsed.root().node.nodeName.endsWith("Invoice"));
  });

  it("deklariert UBL-Namespace und XRechnung 3.0 Customization", () => {
    assert.match(xml, /<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"/);
    assert.equal(one(xml, "CustomizationID"), "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0");
    assert.equal(one(xml, "InvoiceTypeCode"), "380");
  });

  it("escaped Sonderzeichen korrekt", () => {
    assert.match(xml, /Workshop &amp; &lt;Konzeption&gt;/);
    assert.match(xml, /äöüß/);
  });

  it("BR-CO-10: Σ Positionsnetto = Summe Positionen (BT-106)", () => {
    const lines = block(xml, "InvoiceLine").map((l) => num(one(l, "LineExtensionAmount")));
    const lmt = block(xml, "LegalMonetaryTotal")[0];
    assert.equal(Math.round(lines.reduce((a, b) => a + b, 0) * 100) / 100, num(one(lmt, "LineExtensionAmount")));
  });

  it("BR-CO-13/14/15: Netto + USt = Brutto, USt = Σ Teilsummen", () => {
    const lmt = block(xml, "LegalMonetaryTotal")[0];
    const taxTotal = block(xml, "TaxTotal")[0];
    const subtotals = block(taxTotal, "TaxSubtotal");
    const taxSum = subtotals.reduce((s, st) => s + num(all(st, "TaxAmount")[0]), 0);
    const totalTax = num(all(taxTotal, "TaxAmount")[0]);
    assert.equal(Math.round(taxSum * 100) / 100, totalTax);
    assert.equal(Math.round((num(one(lmt, "TaxExclusiveAmount")) + totalTax) * 100) / 100, num(one(lmt, "TaxInclusiveAmount")));
    assert.equal(one(lmt, "PayableAmount"), one(lmt, "TaxInclusiveAmount"));
  });

  it("BR-S-08: USt je Satz = gerundet(Bemessungsgrundlage × Satz)", () => {
    for (const st of block(block(xml, "TaxTotal")[0], "TaxSubtotal")) {
      const base = num(one(st, "TaxableAmount"));
      const rate = num(one(st, "Percent"));
      assert.equal(num(all(st, "TaxAmount")[0]), Math.round(base * rate) / 100);
    }
  });

  it("Positionsnetto = round(Menge × Preis) − Rabatt", () => {
    for (const l of block(xml, "InvoiceLine")) {
      const q = num(one(l, "InvoicedQuantity"));
      const p = num(one(l, "PriceAmount"));
      const allowance = l.includes("<cac:AllowanceCharge>") ? num(one(block(l, "AllowanceCharge")[0], "Amount")) : 0;
      assert.equal(num(one(l, "LineExtensionAmount")), Math.round((Math.round(q * p * 100) / 100 - allowance) * 100) / 100);
    }
  });

  it("enthält XRechnung-Pflichtangaben (BR-DE)", () => {
    assert.equal(one(xml, "BuyerReference"), "14713000-12345-84"); // BR-DE-15
    assert.match(xml, /<cbc:EndpointID schemeID="EM">rechnung@muster-digital\.example<\/cbc:EndpointID>/); // BT-34
    assert.match(xml, /<cbc:EndpointID schemeID="0204">14713000-12345-84<\/cbc:EndpointID>/); // BT-49
    const contact = block(xml, "Contact")[0];
    assert.ok(one(contact, "Name") && one(contact, "Telephone") && one(contact, "ElectronicMail")); // BR-DE-2/6/7
    assert.equal(one(block(xml, "PayeeFinancialAccount")[0], "ID"), "DE89370400440532013000"); // BR-DE-19
  });

  it("Reverse Charge: Kategorie AE mit Befreiungsgrund-Code", () => {
    const rc = generateXRechnung({ ...input, items: [{ title: "Beratung", quantity: 1, unitCode: "HUR", unitPrice: 100, discountPercent: 0, taxRate: 0, taxCategory: "AE" }] });
    assert.equal(one(rc, "TaxExemptionReasonCode"), "VATEX-EU-AE");
    assert.equal(one(block(rc, "TaxTotal")[0], "TaxAmount"), "0.00");
  });

  it("Kleinunternehmer: Kategorie E, 0 %, Befreiungsgrund § 19 UStG, keine USt", () => {
    const ku = generateXRechnung({ ...input, seller: { ...seller, isSmallBusiness: true } });
    const subtotal = block(ku, "TaxSubtotal");
    assert.equal(subtotal.length, 1, "nur eine Steuergruppe");
    assert.equal(one(subtotal[0], "ID"), "E");
    assert.equal(num(one(subtotal[0], "Percent")), 0);
    assert.equal(num(one(subtotal[0], "TaxAmount")), 0);
    assert.equal(one(subtotal[0], "TaxExemptionReason"), "Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG");
    assert.ok(all(ku, "ID").filter((v) => v === "S").length === 0, "keine Position mit Kategorie S");
  });

  it.skipIf(!process.env.UBL_XSD)("validiert gegen das UBL-2.1-XSD (wenn UBL_XSD gesetzt)", () => {
    const dir = mkdtempSync(join(tmpdir(), "xr-"));
    const file = join(dir, "invoice.xml");
    writeFileSync(file, xml);
    execFileSync("xmllint", ["--noout", "--schema", process.env.UBL_XSD!, file], { stdio: "pipe" });
  });
});

describe("XRechnung-Check", () => {
  it("vollständige Rechnung hat keine blockierenden Fehler", () => {
    const r = checkXRechnung(input);
    assert.equal(hasBlockingErrors(r), false, JSON.stringify(r.filter((c) => !c.ok)));
  });

  it("erkennt fehlende IBAN und ungültige Einheit; die Käuferreferenz füllt sich selbst", () => {
    const r = checkXRechnung({
      ...input,
      seller: { ...seller, iban: null },
      buyer: { ...input.buyer, leitwegId: null },
      buyerReference: null,
      items: [{ ...input.items[0], unitCode: "STK" }],
    });
    const failed = r.filter((c) => !c.ok).map((c) => c.id);
    assert.ok(!failed.includes("buyer-reference"));
    assert.ok(failed.includes("seller-iban"));
    assert.ok(failed.includes("units"));
    assert.equal(hasBlockingErrors(r), true);
  });
});

describe("Stornorechnung (InvoiceTypeCode 384)", () => {
  const negate = (items: XRechnungInput["items"]) => items.map((it) => ({ ...it, quantity: -it.quantity }));
  const original = generateXRechnung(input);
  const storno = generateXRechnung({
    ...input,
    number: "ST-NM-261111-001",
    typeCode: "384",
    precedingInvoice: { number: "RE-2026-0001", issueDate: "2026-11-11" },
    dueDate: null,
    items: negate(input.items),
  });

  it("Typcode 384 und BillingReference auf die Originalrechnung", () => {
    assert.equal(one(storno, "InvoiceTypeCode"), "384");
    const ref = block(storno, "InvoiceDocumentReference")[0];
    assert.equal(one(ref, "ID"), "RE-2026-0001");
    assert.equal(one(ref, "IssueDate"), "2026-11-11");
    // UBL-Reihenfolge: BillingReference nach OrderReference, vor AccountingSupplierParty
    assert.ok(storno.indexOf("<cac:OrderReference>") < storno.indexOf("<cac:BillingReference>"));
    assert.ok(storno.indexOf("<cac:BillingReference>") < storno.indexOf("<cac:AccountingSupplierParty>"));
  });

  it("Beträge sind exakt das Spiegelbild der Originalrechnung (Saldo 0)", () => {
    for (const tag of ["LineExtensionAmount", "TaxExclusiveAmount", "TaxInclusiveAmount", "PayableAmount"]) {
      const a = num(one(block(original, "LegalMonetaryTotal")[0], tag));
      const b = num(one(block(storno, "LegalMonetaryTotal")[0], tag));
      assert.equal(a + b, 0, tag);
    }
    assert.equal(num(one(block(original, "TaxTotal")[0], "TaxAmount")) + num(one(block(storno, "TaxTotal")[0], "TaxAmount")), 0);
  });

  it("Preise bleiben positiv (BR-27), Positionsnetto folgt der Mengenformel", () => {
    for (const l of block(storno, "InvoiceLine")) {
      const q = num(one(l, "InvoicedQuantity"));
      const p = num(one(l, "PriceAmount"));
      assert.ok(p >= 0 && q < 0);
      const allowance = l.includes("<cac:AllowanceCharge>") ? num(one(block(l, "AllowanceCharge")[0], "Amount")) : 0;
      assert.equal(num(one(l, "LineExtensionAmount")), Math.round((Math.round(q * p * 100) / 100 - allowance) * 100) / 100);
    }
  });

  it("Check: keine Fehler für eine vollständige Stornorechnung", () => {
    const r = checkXRechnung({ ...input, typeCode: "384", precedingInvoice: { number: "RE-2026-0001", issueDate: "2026-11-11" }, dueDate: null, items: negate(input.items) });
    assert.equal(hasBlockingErrors(r), false, JSON.stringify(r.filter((c) => !c.ok)));
    const missingRef = checkXRechnung({ ...input, typeCode: "384", precedingInvoice: null, items: negate(input.items) });
    assert.ok(missingRef.some((c) => c.id === "preceding-invoice" && !c.ok));
  });

  it.skipIf(!process.env.UBL_XSD)("validiert gegen das UBL-2.1-XSD (wenn UBL_XSD gesetzt)", () => {
    const dir = mkdtempSync(join(tmpdir(), "xr-st-"));
    const file = join(dir, "storno.xml");
    writeFileSync(file, storno);
    execFileSync("xmllint", ["--noout", "--schema", process.env.UBL_XSD!, file], { stdio: "pipe" });
  });
});

describe("Käuferreferenz (BT-10) für normale Firmenkunden", () => {
  const b2b: XRechnungInput = {
    ...input,
    buyer: { name: "Muster GmbH", street: "Hafenstraße 8", zip: "20457", city: "Hamburg", countryCode: "DE", email: "rechnung@muster.de", customerNumber: "K-10001" },
    purchaseOrderReference: null,
    buyerReference: null,
  };

  it("Rangfolge: Leitweg-ID, eigene Referenz, Bestellnummer, Kundennummer, Rechnungsnummer", () => {
    assert.deepEqual(buyerReferenceOf(input), { value: "14713000-12345-84", source: "leitweg" });
    assert.deepEqual(buyerReferenceOf({ ...b2b, buyerReference: "KST-4711" }), { value: "KST-4711", source: "manual" });
    assert.deepEqual(buyerReferenceOf({ ...b2b, purchaseOrderReference: "BEST-1" }), { value: "BEST-1", source: "order" });
    assert.deepEqual(buyerReferenceOf(b2b), { value: "K-10001", source: "customer" });
    assert.deepEqual(buyerReferenceOf({ ...b2b, buyer: { ...b2b.buyer, customerNumber: "  " } }), { value: "RE-2026-0001", source: "number" });
  });

  it("ohne Leitweg-ID und ohne eigene Referenz entsteht trotzdem eine gültige XRechnung", () => {
    const r = checkXRechnung(b2b);
    assert.equal(hasBlockingErrors(r), false, JSON.stringify(r.filter((c) => !c.ok)));
    assert.match(r.find((c) => c.id === "buyer-reference")!.label, /automatisch aus der Kundennummer/);
    assert.equal(one(generateXRechnung(b2b), "BuyerReference"), "K-10001");
  });

  it("im Entwurf ohne Nummer gilt der Check als erfüllt (die Nummer kommt beim Festschreiben)", () => {
    const draft = { ...b2b, number: null, buyer: { ...b2b.buyer, customerNumber: null } };
    const c = checkXRechnung(draft).find((x) => x.id === "buyer-reference")!;
    assert.equal(c.ok, true);
    assert.match(c.label, /Rechnungsnummer/);
  });
});
