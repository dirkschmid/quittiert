import { describe, expect, it } from "vitest";
import { computeIncomeStatement, type ReportDocument, type ReportReceipt, type ReportVatPayment, type TaxProfile } from "@/lib/reports";
import { yearPeriod } from "@/lib/periods";
import { availableNet, prevMonthNetToDate } from "../figures";

const year = yearPeriod(2026);
const groupOf = () => ({ code: "4930", label: "Bürobedarf" });

/** 10.000 € netto zu 19 %, am 20.03. voll bezahlt */
const paid: ReportDocument = {
  id: "d1", number: "EM-R-1", type: "INVOICE", issueDate: "2026-03-01", buyerName: "Muster GmbH", buyerCountryCode: "DE", smallBusiness: false,
  netTotal: 10_000, taxTotal: 1_900, grossTotal: 11_900,
  groups: [{ category: "S", rate: 19, base: 10_000, tax: 1_900 }],
  payments: [{ id: "p1", date: "2026-03-20", amount: 11_900 }],
};
/** 5.000 € netto, ausgestellt, aber noch nicht bezahlt */
const unpaid: ReportDocument = { ...paid, id: "d2", number: "EM-R-2", issueDate: "2026-10-01", netTotal: 5_000, taxTotal: 950, grossTotal: 5_950, groups: [{ category: "S", rate: 19, base: 5_000, tax: 950 }], payments: [] };
const receipt: ReportReceipt = { id: "r1", supplierName: "Hoster", receiptNumber: "H-1", receiptDate: "2026-04-02", paidAt: "2026-04-05", net: 1_000, tax: 190, gross: 1_190, account: "4930", accountLabel: "Bürobedarf" };

const available = (docs: ReportDocument[], receipts: ReportReceipt[], profile: TaxProfile, reservePercent = 35, reserve = 3_500, vatPayments: ReportVatPayment[] = []) =>
  availableNet({ statement: computeIncomeStatement(docs, receipts, year, profile, groupOf, [], vatPayments), reserve, reservePercent, smallBusiness: profile.smallBusiness, year: 2026 });

describe("Verfügbares Netto: Überschuss − Rücklage − darin enthaltene USt", () => {
  it("Regelbesteuerung, Ist: 10.710 − 3.500 − 1.710 = 5.500", () => {
    const a = available([paid], [receipt], { smallBusiness: false, method: "IST" });
    expect(a.profit).toBe(10_710);
    expect(a.vat).toBe(1_710);
    expect(a.amount).toBe(5_500);
  });

  it("Soll: USt aus unbezahlten Rechnungen steckt nicht im Überschuss und wird nicht abgezogen", () => {
    const ist = available([paid, unpaid], [receipt], { smallBusiness: false, method: "IST" });
    const soll = available([paid, unpaid], [receipt], { smallBusiness: false, method: "SOLL" });
    expect(soll.vat).toBe(1_710);
    expect(soll.amount).toBe(ist.amount);
  });

  it("Vorsteuer aus unbezahlten Belegen zählt erst mit der Zahlung", () => {
    const a = available([paid], [{ ...receipt, paidAt: null }], { smallBusiness: false, method: "IST" });
    expect(a.profit).toBe(11_900);
    expect(a.vat).toBe(1_900);
    expect(a.amount).toBe(6_500);
  });

  it("Schon gezahlte USt zählt nicht doppelt: Überschuss sinkt, offene USt sinkt gleich", () => {
    const before = available([paid], [receipt], { smallBusiness: false, method: "IST" });
    const z: ReportVatPayment = { id: "z1", kind: "PAYMENT", amount: 1_000, paidAt: "2026-05-10", periodKey: "2026-04", dueDate: "2026-05-10", assignedYear: null, note: null };
    const after = available([paid], [receipt], { smallBusiness: false, method: "IST" }, 35, 3_500, [z]);
    expect(after.profit).toBe(before.profit - 1_000);
    expect(after.vat).toBe(before.vat - 1_000);
    expect(after.amount).toBe(before.amount);
  });

  it("Erstattung erhöht Überschuss und offene USt gleich", () => {
    const before = available([paid], [receipt], { smallBusiness: false, method: "IST" });
    const z: ReportVatPayment = { id: "z2", kind: "REFUND", amount: 200, paidAt: "2026-06-03", periodKey: "2026-05", dueDate: null, assignedYear: null, note: null };
    const after = available([paid], [receipt], { smallBusiness: false, method: "IST" }, 35, 3_500, [z]);
    expect(after.amount).toBe(before.amount);
  });

  it("Vorsteuer-Überhang erhöht das Verfügbare", () => {
    const a = available([], [receipt], { smallBusiness: false, method: "IST" }, 35, 0);
    expect(a.vat).toBe(-190);
    expect(a.amount).toBe(-1_000);
  });

  it("nach Wechsel zur Kleinunternehmerregelung: USt aus der regelbesteuerten Zeit wird weiter abgezogen", () => {
    const a = available([paid], [receipt], { smallBusiness: true, method: "IST" }, 0, 0);
    expect(a.profit).toBe(10_710); // 11.900 Zufluss − 1.190 Beleg brutto
    expect(a.vat).toBe(1_900);
    expect(a.amount).toBe(8_810);
  });

  it("reiner Kleinunternehmer mit 0 %: keine USt, keine Rücklage, Verfügbares = Überschuss", () => {
    const ku: ReportDocument = { ...paid, smallBusiness: true, taxTotal: 0, grossTotal: 10_000, groups: [{ category: "E", rate: 0, base: 10_000, tax: 0 }], payments: [{ id: "p1", date: "2026-03-20", amount: 10_000 }] };
    const a = available([ku], [receipt], { smallBusiness: true, method: "IST" }, 0, 999);
    expect(a.vat).toBe(0);
    expect(a.reserve).toBe(0);
    expect(a.amount).toBe(a.profit);
    expect(a.amount).toBe(8_810);
  });
});

describe("Vormonat bis zum selben Tag", () => {
  const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
  const invoices = [
    { issueDate: at(2026, 10, 10), net: 1_000 },
    { issueDate: at(2026, 10, 18), net: 500 },
    { issueDate: at(2026, 10, 19), net: 700 },
    { issueDate: at(2026, 10, 31), net: 50 },
    { issueDate: at(2026, 11, 2), net: 300 },
  ];

  it("vor dem 5. kein Vergleich", () => {
    expect(prevMonthNetToDate(invoices, at(2026, 11, 1))).toBeNull();
    expect(prevMonthNetToDate(invoices, at(2026, 11, 4))).toBeNull();
  });

  it("zählt den echten Umsatz des Vormonats bis zum selben Tag", () => {
    expect(prevMonthNetToDate(invoices, at(2026, 11, 18))).toBe(1_500);
  });

  it("am Monatsletzten zählt der ganze Vormonat (auch der 31.)", () => {
    expect(prevMonthNetToDate(invoices, at(2026, 11, 30))).toBe(2_250);
  });

  it("Januar vergleicht mit Dezember des Vorjahres", () => {
    expect(prevMonthNetToDate([{ issueDate: at(2025, 12, 3), net: 400 }, { issueDate: at(2025, 12, 28), net: 9 }], at(2026, 1, 20))).toBe(400);
  });

  it("ohne Umsatz im Vormonat: 0, die Karte zeigt dann keine Prozentzahl", () => {
    expect(prevMonthNetToDate([], at(2026, 11, 18))).toBe(0);
  });
});
