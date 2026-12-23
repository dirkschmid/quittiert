import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { foreignTotal, parseAmount, parseReceiptText } from "../receipt-parser";

const now = new Date(2026, 10, 11);

// Echte Tesseract-Ausgaben (deu+eng) der Testbelege
const QUITTUNG = `Büromarkt Böttcher AG
Kantstraße 42 - 10625 Berlin
USt-IdNr. DE812345678

Beleg-Nr.: 2026-118734
Datum: 04.11.2026 14:32
Druckerpapier A4 5x 24,95
Ordner breit 6x 17,94
Kugelschreiber 21,31
Netto 64,20 EUR
MwSt 19% 12,20 EUR
SUMME EUR 76,40
Gegeben EC-Karte 76,40

Vielen Dank für Ihren Einkauf!`;

const BEWIRTUNG = `Trattoria Da Marco
Oranienburger Str. 7, 10178 Berlin
Rechnung Nr. 4471
Datum 07.11.26
2x Pasta Arrabbiata 25,80
1x Tiramisu 7,50
2x Wasser 0,751 9,00
Netto 7%: 31,12
MwSt 7%: 2,18
Netto 19%: 7,56
MwSt 19%: 1,44
Gesamtbetrag: 42,30 EUR`;

// pdf.js-Textebene einer digitalen Rechnung (Empfänger „Erika Muster“ steht im Anschriftfeld)
const PDF = `Serverwerk Online GmbH
Am Rechenzentrum 3 · 90402 Nürnberg
Erika Muster
Friedrichstraße 123
10117 Berlin
Rechnung
Rechnungsnummer: R0024512893
Rechnungsdatum: 01.11.2026
Kundennummer: K0815
Position Betrag
Cloud-Server M (10/2026) 13,10 €
Speicherbox 1 TB 3,81 €
Domain muster.example 0,83 €
Summe netto 17,74 €
zzgl. 19 % USt. 3,37 €
Rechnungsbetrag 21,11 €
Der Betrag wird per Lastschrift eingezogen.`;

describe("parseAmount", () => {
  it("deutsche und englische Schreibweise", () => {
    assert.equal(parseAmount("1.234,56"), 1234.56);
    assert.equal(parseAmount("76,40"), 76.4);
    assert.equal(parseAmount("1,234.56"), 1234.56);
    assert.equal(parseAmount("21.11"), 21.11);
  });
});

describe("parseReceiptText", () => {
  it("Kassenquittung (OCR): alle Felder, Rückgeld-Zeile wird ignoriert", () => {
    const r = parseReceiptText(QUITTUNG, { now });
    assert.equal(r.supplierName, "Büromarkt Böttcher AG");
    assert.equal(r.receiptDate, "2026-11-04");
    assert.equal(r.receiptNumber, "2026-118734");
    assert.equal(r.grossAmount, 76.4);
    assert.equal(r.netAmount, 64.2);
    assert.equal(r.taxAmount, 12.2);
    assert.equal(r.taxRate, 19);
    assert.equal(r.consistent, true);
    assert.equal(r.skr03Account, "4930");
  });

  it("Bewirtungsbeleg mit zwei Steuersätzen", () => {
    const r = parseReceiptText(BEWIRTUNG, { now });
    assert.equal(r.supplierName, "Trattoria Da Marco");
    assert.equal(r.receiptDate, "2026-11-07");
    assert.equal(r.receiptNumber, "4471");
    assert.equal(r.grossAmount, 42.3);
    assert.deepEqual(r.taxLines, [
      { rate: 19, net: 7.56, tax: 1.44 },
      { rate: 7, net: 31.12, tax: 2.18 },
    ]);
    assert.equal(r.netAmount, 38.68);
    assert.equal(r.taxAmount, 3.62);
    assert.equal(r.taxRate, 7);
    assert.equal(r.consistent, true);
    assert.equal(r.skr03Account, "4650");
  });

  it("digitale PDF-Rechnung, eigener Firmenname wird nicht als Lieferant erkannt", () => {
    const r = parseReceiptText(PDF, { now, exclude: ["Erika Muster"] });
    assert.equal(r.supplierName, "Serverwerk Online GmbH");
    assert.equal(r.receiptDate, "2026-11-01");
    assert.equal(r.receiptNumber, "R0024512893");
    assert.equal(r.grossAmount, 21.11);
    assert.equal(r.netAmount, 17.74);
    assert.equal(r.taxAmount, 3.37);
    assert.equal(r.taxRate, 19);
    assert.equal(r.consistent, true);
    assert.equal(r.skr03Account, "4920");
  });

  it("nur Bruttobetrag + Satz → Netto/USt werden berechnet", () => {
    const r = parseReceiptText("Taxi Berlin\nFahrt am 03.11.2026\nInkl. 7% MwSt\nGesamt 23,50 €", { now });
    assert.equal(r.grossAmount, 23.5);
    assert.equal(r.taxRate, 7);
    assert.equal(r.netAmount, 21.96);
    assert.equal(r.taxAmount, 1.54);
    assert.equal(r.skr03Account, "4673");
  });

  it("liefert lieber nichts als Unsinn", () => {
    const r = parseReceiptText("Hallo Welt\nohne Beträge", { now });
    assert.equal(r.grossAmount, undefined);
    assert.equal(r.receiptDate, undefined);
    assert.equal(r.consistent, false);
  });

  it("ignoriert unplausible Daten (Zukunft)", () => {
    const r = parseReceiptText("Firma GmbH\nLieferdatum 01.01.2030\nRechnungsdatum 02.11.2026\nSumme 10,00", { now });
    assert.equal(r.receiptDate, "2026-11-02");
  });
});

describe("Englische Rechnungen und fremde Währung", () => {
  const invoice = (sign: string, suffix = "") => `Invoice
Invoice number 9BF0758D-14408915
Date of issue November 16, 2026
Date due November 16, 2026
Beispiel Ireland, Limited Bill to
support@example.com
${sign}17.85${suffix} due November 16, 2026
Prepaid usage 1 ${sign}15.00 19% ${sign}15.00
Subtotal ${sign}15.00
Total excluding tax ${sign}15.00
VAT - Germany 19% on ${sign}15.00 ${sign}2.85
Total ${sign}17.85
Amount due ${sign}17.85${suffix}`;
  const read = (t: string) => parseReceiptText(t, { now: new Date(2026, 11, 1) });

  it("Lieferant statt Datumszeile, englisches Datum, US-Dollar", () => {
    const r = read(invoice("$", " USD"));
    assert.equal(r.supplierName, "Beispiel Ireland Limited");
    assert.equal(r.receiptDate, "2026-11-16");
    assert.equal(r.grossAmount, 17.85);
    assert.equal(r.currency, "USD");
    assert.deepEqual(foreignTotal(invoice("$", " USD")), { amount: 17.85, currency: "USD" });
  });

  it("dieselbe Rechnung in Euro: keine fremde Währung", () => {
    assert.equal(read(invoice("€")).currency, undefined);
    assert.equal(foreignTotal(invoice("€")), null);
  });

  it("Code hinter dem Betrag zählt vor dem Zeichen, Vermerk ohne Zeichen am Betrag", () => {
    assert.equal(read("Shop LLC\nTotal $20.00 CAD").currency, "CAD");
    assert.equal(read("Hotel AG\nTotal CHF 120.00").currency, "CHF");
    assert.equal(read("Shop LLC\nCurrency: GBP\nTotal 20.00").currency, "GBP");
  });

  it("Euro am Betrag gewinnt, Fremdwährung nur im Kleingedruckten zählt nicht", () => {
    assert.equal(read("Laden GmbH\nGesamt 20,00 €\nentspricht $ 23.10").currency, undefined);
    assert.equal(read("Laden GmbH\nSumme 20,00\nWir akzeptieren USD").currency, undefined);
  });

  it("Telekom ist ein Lieferant, eine Telefonzeile nicht", () => {
    assert.equal(read("Telekom Deutschland GmbH\nGesamt 39,95 €").supplierName, "Telekom Deutschland GmbH");
    assert.equal(read("Tel. 030 123456\nCafé Sonne\nSumme 4,50 €").supplierName, "Café Sonne");
  });
});
