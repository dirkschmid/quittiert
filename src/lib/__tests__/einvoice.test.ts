import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkEInvoiceTotals, detectEInvoiceSyntax, parseEInvoice, EInvoiceError } from "../einvoice";
import { generateXRechnung, type XRechnungInput } from "../xrechnung";

const cii = readFileSync(join(import.meta.dirname, "fixtures", "factur-x-en16931.xml"), "utf8");

const seller: XRechnungInput["seller"] = {
  name: "Muster Digital GmbH", street: "Friedrichstraße 123", zip: "10117", city: "Berlin", countryCode: "DE",
  vatId: "DE123456789", taxNumber: "30/123/45678", email: "rechnung@muster-digital.example", phone: "+49 30 1234567",
  contactName: "Max Mustermann", iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX", accountHolder: "Muster Digital GmbH",
};
const ubl = generateXRechnung({
  number: "RE-ABC-261112-001", issueDate: "2026-11-12", dueDate: "2026-11-26", serviceDateStart: "2026-11-01", serviceDateEnd: "2026-11-10",
  seller,
  buyer: { name: "Kunde AG", street: "Weg 2", zip: "20095", city: "Hamburg", countryCode: "DE", email: "ap@kunde.de" },
  buyerReference: "PO-77",
  items: [
    { title: "Beratung", quantity: 8, unitCode: "HUR", unitPrice: 120, discountPercent: 0, taxRate: 19, taxCategory: "S" },
    { title: "Fachbuch", quantity: 1, unitCode: "C62", unitPrice: 30, discountPercent: 0, taxRate: 7, taxCategory: "S" },
  ],
});

describe("E-Rechnung lesen", () => {
  it("erkennt die Syntax am Wurzelelement", () => {
    assert.equal(detectEInvoiceSyntax(ubl), "UBL");
    assert.equal(detectEInvoiceSyntax(cii), "CII");
    assert.equal(detectEInvoiceSyntax("<?xml version='1.0'?><Document><BkToCstmrStmt/></Document>"), null);
    assert.throws(() => parseEInvoice("<foo/>"), EInvoiceError);
  });

  it("UBL (eigene XRechnung) – Round-Trip ohne Verlust", () => {
    const e = parseEInvoice(ubl);
    assert.equal(e.syntax, "UBL");
    assert.equal(e.number, "RE-ABC-261112-001");
    assert.equal(e.issueDate, "2026-11-12");
    assert.equal(e.dueDate, "2026-11-26");
    assert.equal(e.seller.name, "Muster Digital GmbH");
    assert.equal(e.seller.vatId, "DE123456789");
    assert.equal(e.seller.city, "Berlin");
    assert.equal(e.payment.iban, "DE89370400440532013000");
    assert.equal(e.lines.length, 2);
    assert.equal(e.lines[0].unitCode, "HUR");
    assert.deepEqual(e.taxes.map((t) => [t.rate, t.base, t.tax]), [[19, 960, 182.4], [7, 30, 2.1]]);
    assert.equal(e.totals.gross, 1174.5);
    assert.ok(checkEInvoiceTotals(e).ok);
  });

  it("CII (ZUGFeRD/Factur-X EN 16931)", () => {
    const e = parseEInvoice(cii);
    assert.equal(e.syntax, "CII");
    assert.equal(e.number, "HO-2026-11-4711");
    assert.equal(e.issueDate, "2026-11-03");
    assert.equal(e.dueDate, "2026-11-17");
    assert.equal(e.serviceDateStart, "2026-11-02");
    assert.equal(e.seller.name, "Büromarkt Hansen GmbH");
    assert.equal(e.seller.vatId, "DE298765431");
    assert.equal(e.seller.taxNumber, "22/815/04711");
    assert.equal(e.seller.street, "Mönckebergstraße 7");
    assert.equal(e.payment.iban, "DE02120300000000202051");
    assert.equal(e.lines[1].name, "Fachbuch „Steuern für Selbstständige“");
    assert.deepEqual(e.taxes.map((t) => t.rate), [19, 7]);
    assert.deepEqual([e.totals.net, e.totals.tax, e.totals.gross], [68.49, 10.77, 79.26]);
    assert.ok(checkEInvoiceTotals(e).ok);
  });

  it("meldet Summen, die nicht aufgehen", () => {
    const broken = cii.replace("<ram:GrandTotalAmount>79.26", "<ram:GrandTotalAmount>80.26");
    const c = checkEInvoiceTotals(parseEInvoice(broken));
    assert.equal(c.ok, false);
    assert.match(c.problems[0], /Netto \+ Steuer/);
  });
});
