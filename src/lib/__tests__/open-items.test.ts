import { describe, expect, it } from "vitest";
import { openItemsAt, openItemsCsv, type OpenItemInvoice, type OpenItemReceipt } from "../open-items";

const inv = (o: Partial<OpenItemInvoice> & Pick<OpenItemInvoice, "number" | "issueDate" | "gross">): OpenItemInvoice => ({ id: o.number, dueDate: null, buyerName: "Kunde", payments: [], cancelledOn: null, ...o });
const rec = (o: Partial<OpenItemReceipt> & Pick<OpenItemReceipt, "id" | "gross">): OpenItemReceipt => ({ supplierName: "Lieferant", receiptNumber: null, receiptDate: "2026-12-01", paidAt: null, ...o });

describe("Offene Posten zum Stichtag", () => {
  const invoices = [
    // Dezember gestellt, im Januar bezahlt: zum 31.12. offen, 31 Tage überfällig
    inv({ number: "RE-1", issueDate: "2026-11-20", dueDate: "2026-11-30", gross: 1190, payments: [{ date: "2027-01-08", amount: 1190 }] }),
    // Teilzahlung im Dezember, Rest im Januar
    inv({ number: "RE-2", issueDate: "2026-12-10", dueDate: "2027-01-10", gross: 2000, payments: [{ date: "2026-12-20", amount: 800 }, { date: "2027-01-05", amount: 1200 }] }),
    // vollständig bezahlt vor dem Stichtag
    inv({ number: "RE-3", issueDate: "2026-12-01", gross: 500, payments: [{ date: "2026-12-15", amount: 500 }] }),
    // storniert im Dezember: aufgehoben
    inv({ number: "RE-4", issueDate: "2026-12-02", gross: 300, cancelledOn: "2026-12-05" }),
    // storniert erst im Januar: zum 31.12. noch offen
    inv({ number: "RE-5", issueDate: "2026-12-03", gross: 400, cancelledOn: "2027-01-02" }),
    // nach dem Stichtag gestellt
    inv({ number: "RE-6", issueDate: "2027-01-02", gross: 900 }),
  ];
  const receipts = [
    rec({ id: "b1", supplierName: "Hosting AG", gross: 19.95, paidAt: "2027-01-03" }),
    rec({ id: "b2", gross: 50, paidAt: "2026-12-20" }),
    rec({ id: "b3", gross: 80, receiptDate: "2027-01-01" }),
    rec({ id: "b4", gross: 12, receiptDate: null }),
  ];
  const o = openItemsAt(invoices, receipts, "2026-12-31");

  it("rekonstruiert Forderungen aus den Zahlungen bis zum Stichtag", () => {
    expect(o.receivables.map((i) => [i.number, i.paid, i.open, i.overdueDays])).toEqual([
      ["RE-1", 0, 1190, 31],
      ["RE-5", 0, 400, 0],
      ["RE-2", 800, 1200, 0],
    ]);
    expect(o.totalReceivables).toBe(2790);
  });

  it("unbezahlte Belege mit Belegdatum bis zum Stichtag", () => {
    expect(o.payables.map((i) => [i.partner, i.open])).toEqual([["Hosting AG", 19.95]]);
    expect(o.totalPayables).toBe(19.95);
  });

  it("CSV mit Semikolon, Dezimalkomma und Summen", () => {
    const csv = openItemsCsv(o);
    expect(csv.startsWith("﻿Art;Nummer;Datum;Fällig;Kunde/Lieferant;Brutto;Bezahlt bis Stichtag;Offen am 31.12.2026;Tage überfällig\r\n")).toBe(true);
    expect(csv).toContain("Forderung;RE-2;10.12.2026;10.01.2027;Kunde;2000,00;800,00;1200,00;\r\n");
    expect(csv).toContain("Verbindlichkeit;;01.12.2026;;Hosting AG;19,95;0,00;19,95;\r\n");
    expect(csv).toContain("Summe Forderungen;;;;;;;2790,00;\r\n");
  });

  it("früherer Stichtag: Rechnungen danach fehlen, Zahlungen danach zählen nicht", () => {
    const nov = openItemsAt(invoices, receipts, "2026-11-30");
    expect(nov.receivables.map((i) => i.number)).toEqual(["RE-1"]);
    expect(nov.payables).toEqual([]);
  });
});
