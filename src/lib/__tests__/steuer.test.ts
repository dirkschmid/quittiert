import { describe, expect, it } from "vitest";
import { quarterPeriod, yearPeriod } from "../periods";
import { computeIncomeStatement, computeVatReturn, taxGroups, type ReportDocument, type ReportReceipt, type TaxProfile } from "../reports";

/**
 * EÜR und UStVA an einem durchgerechneten Quartal:
 *  RE-1  1.000 € netto zu 19 % + 200 € netto zu 7 % → 1.404 € brutto, in zwei Raten bezahlt (eine davon im Folgequartal)
 *  RE-2  500 € netto zu 19 % → 595 € brutto, bezahlt, dann storniert und erstattet (ST-2, −595 €)
 *  Belege: Büro 119 € (19 %), Bewirtung 107 € (7 %), ein unbezahlter Beleg
 */
const doc = (p: Partial<ReportDocument> & { id: string; lines: { rate: number; net: number }[] }): ReportDocument => {
  const groups = taxGroups(p.lines.map((l) => ({ category: "S", rate: l.rate, lineNet: l.net })), !!p.smallBusiness);
  const net = groups.reduce((s, g) => s + g.base, 0);
  const tax = groups.reduce((s, g) => s + g.tax, 0);
  return { number: p.id, type: "INVOICE", issueDate: "2026-07-10", buyerName: "Kunde", buyerCountryCode: "DE", smallBusiness: false, netTotal: net, taxTotal: tax, grossTotal: net + tax, groups, payments: [], ...p };
};
const re1 = doc({ id: "RE-1", lines: [{ rate: 19, net: 1000 }, { rate: 7, net: 200 }], payments: [{ id: "p1", date: "2026-08-01", amount: 702 }, { id: "p2", date: "2026-10-05", amount: 702 }] });
const re2 = doc({ id: "RE-2", issueDate: "2026-07-20", lines: [{ rate: 19, net: 500 }], payments: [{ id: "p3", date: "2026-07-25", amount: 595 }] });
const st2 = doc({ id: "ST-2", type: "CANCELLATION", issueDate: "2026-09-01", lines: [{ rate: 19, net: -500 }], payments: [{ id: "p4", date: "2026-09-03", amount: -595 }] });
const receipts: ReportReceipt[] = [
  { id: "b1", supplierName: "Büro", receiptNumber: "B-1", receiptDate: "2026-07-02", paidAt: "2026-07-03", net: 100, tax: 19, gross: 119, account: "4930", accountLabel: "Bürobedarf" },
  { id: "b2", supplierName: "Restaurant", receiptNumber: "B-2", receiptDate: "2026-08-15", paidAt: "2026-08-15", net: 100, tax: 7, gross: 107, account: "4650", accountLabel: "Bewirtung" },
  { id: "b3", supplierName: "Offen", receiptNumber: "B-3", receiptDate: "2026-09-20", paidAt: null, net: 50, tax: 9.5, gross: 59.5, account: "4930", accountLabel: "Bürobedarf" },
];
const groupOf = (code: string | null) => ({ code: code ?? "x", label: code === "4650" ? "Bewirtungskosten" : "Bürobedarf" });
const q3 = quarterPeriod(2026, 3);
const regel: TaxProfile = { smallBusiness: false, method: "IST" };
const ku: TaxProfile = { smallBusiness: true, method: "IST" };

describe("UStVA (Regelbesteuerung)", () => {
  it("Soll: Rechnungsdatum zählt, Storno saldiert, Kz 83 = USt − Vorsteuer", () => {
    const v = computeVatReturn([re1, re2, st2], receipts, q3, "SOLL");
    const kz = (k: string) => v.lines.find((l) => l.key === k)!;
    expect(kz("kz81").amount).toBe(1000); // 1.000 + 500 − 500
    expect(kz("kz81").tax).toBe(190);
    expect(kz("kz86").amount).toBe(200);
    expect(kz("kz86").tax).toBe(14);
    expect(kz("kz66").amount).toBe(35.5); // alle drei Belege nach Belegdatum, auch der unbezahlte
    expect(v.payable).toBe(168.5);
  });
  it("Ist: nur Zahlungseingänge, Teilzahlung anteilig, Erstattung mindert", () => {
    const v = computeVatReturn([re1, re2, st2], receipts, q3, "IST");
    const kz = (k: string) => v.lines.find((l) => l.key === k)!;
    expect(kz("kz81").amount).toBe(500); // Hälfte von RE-1 (500) + RE-2 (500) − Erstattung (500)
    expect(kz("kz86").amount).toBe(100);
    expect(v.payable).toBe(r2(95 + 7 - 35.5));
  });
});

describe("EÜR", () => {
  it("Regelbesteuerung: Einnahmen netto + vereinnahmte USt, Ausgaben netto + Vorsteuer, Bewirtung 70 %", () => {
    const e = computeIncomeStatement([re1, re2, st2], receipts, q3, regel, groupOf);
    const inc = (k: string) => e.income.find((l) => l.key === k)?.amount ?? 0;
    const exp = (k: string) => e.expenses.find((l) => l.key === k)?.amount ?? 0;
    expect(inc("taxable")).toBe(600); // 600 aus RE-1 (Hälfte), 500 RE-2, −500 Erstattung
    expect(inc("vat")).toBe(102);
    expect(e.totalIncome).toBe(702);
    expect(exp("acc-4930")).toBe(100); // netto; unbezahlter Beleg zählt nicht
    expect(exp("acc-4650")).toBe(70); // 70 % von 100
    expect(exp("vst")).toBe(26); // gezahlte Vorsteuer 19 + 7
    expect(e.totalExpenses).toBe(196);
    expect(e.profit).toBe(506);
    expect(e.unpaidReceipts.map((u) => u.id)).toEqual(["b3"]);
  });
  it("Kleinunternehmer: Einnahmen brutto als KU-Umsatz, Ausgaben brutto, keine Vorsteuer", () => {
    const k1 = doc({ id: "K-1", smallBusiness: true, lines: [{ rate: 0, net: 1000 }], payments: [{ id: "k1", date: "2026-07-15", amount: 400 }, { id: "k2", date: "2026-08-15", amount: 600 }] });
    const e = computeIncomeStatement([k1], receipts, q3, ku, groupOf);
    expect(e.income.map((l) => [l.key, l.amount])).toEqual([["ku", 1000]]);
    expect(e.expenses.find((l) => l.key === "acc-4930")!.amount).toBe(119);
    expect(e.expenses.find((l) => l.key === "acc-4650")!.amount).toBe(74.9);
    expect(e.expenses.some((l) => l.key === "vst")).toBe(false);
    expect(e.profit).toBe(r2(1000 - 119 - 74.9));
    expect(computeVatReturn([k1], [], q3, "IST").lines.find((l) => l.key === "kz81")!.amount).toBe(0);
  });
  it("Jahr: Restzahlung aus dem Folgequartal zählt dort", () => {
    const year = computeIncomeStatement([re1], [], yearPeriod(2026), regel, groupOf);
    expect(year.totalIncome).toBe(1404);
  });
});

function r2(v: number) {
  return Math.round(v * 100) / 100;
}
