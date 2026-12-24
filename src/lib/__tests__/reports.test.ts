import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { yearPeriod, quarterPeriod } from "../periods";
import {
  computeIncomeStatement,
  computeSmallBusinessMonitor,
  computeVatReturn,
  euerVatRows,
  parseReportPeriod,
  previousYearPeriod,
  taxGroups,
  type ReportDocument,
  type ReportReceipt,
  type ReportVatPayment,
  vatPaymentYear,
} from "../reports";

const doc = (p: Partial<ReportDocument> & { net: number; rate?: number }): ReportDocument => {
  const rate = p.rate ?? 19;
  const groups = p.groups ?? taxGroups([{ category: rate ? "S" : "E", rate, lineNet: p.net }], !!p.smallBusiness);
  const tax = groups.reduce((s, g) => s + g.tax, 0);
  return {
    id: p.id ?? "d1", number: p.number ?? "RE-1", type: p.type ?? "INVOICE", issueDate: p.issueDate ?? "2026-03-10", buyerName: "Kunde", buyerCountryCode: p.buyerCountryCode ?? "DE",
    smallBusiness: !!p.smallBusiness, netTotal: p.net, taxTotal: tax, grossTotal: p.net + tax, groups, payments: p.payments ?? [],
  };
};
const receipt = (p: Partial<ReportReceipt>): ReportReceipt => ({
  id: "r1", supplierName: "Lieferant", receiptNumber: null, receiptDate: "2026-03-05", paidAt: "2026-03-06", net: 100, tax: 19, gross: 119, account: "4930", accountLabel: "Bürobedarf", ...p,
});
const groupOf = (code: string | null) => ({ code: code ?? "4900", label: code === "4650" ? "Bewirtungskosten" : code === "4930" ? "Bürobedarf" : "Sonstiges" });
const q1 = quarterPeriod(2026, 1);

describe("Zeitraum", () => {
  it("liest Jahr, Quartal und Monat aus der URL", () => {
    assert.equal(parseReportPeriod(2026, "Q2").from, "2026-04-01");
    assert.equal(parseReportPeriod(2026, "M02").to, "2026-02-28");
    assert.equal(parseReportPeriod(2026, "unsinn").key, "2026");
    assert.equal(previousYearPeriod(q1).key, "2025-Q1");
  });
});

describe("Umsatzsteuer-Voranmeldung", () => {
  it("Soll: nach Rechnungsdatum, Kz 81 in vollen Euro abgerundet, Kz 83 = USt − Vorsteuer", () => {
    const v = computeVatReturn([doc({ net: 1000.99 }), doc({ id: "d2", net: 200, rate: 7 })], [receipt({})], q1, "SOLL");
    const kz = (k: string) => v.lines.find((l) => l.key === k)!;
    assert.equal(kz("kz81").amount, 1000);
    assert.equal(kz("kz81").tax, 190);
    assert.equal(kz("kz86").amount, 200);
    assert.equal(kz("kz86").tax, 14);
    assert.equal(kz("kz66").amount, 19);
    assert.equal(v.payable, 185);
    assert.equal(kz("kz81").copyValue, "1000");
  });
  it("Ist: nur Zahlungseingänge im Zeitraum, Teilzahlung anteilig", () => {
    const d = doc({ net: 1000, payments: [{ id: "p1", date: "2026-02-01", amount: 595 }, { id: "p2", date: "2026-05-01", amount: 595 }] });
    const v = computeVatReturn([d], [], q1, "IST");
    assert.equal(v.lines.find((l) => l.key === "kz81")!.amount, 500);
    assert.equal(v.lines.find((l) => l.key === "kz81")!.entries.length, 1);
  });
  it("Stornorechnung saldiert, Kleinunternehmer-Rechnungen zählen nicht", () => {
    const v = computeVatReturn([doc({ net: 1000 }), doc({ id: "s", type: "CANCELLATION", net: -1000 }), doc({ id: "ku", net: 500, smallBusiness: true })], [], q1, "SOLL");
    assert.equal(v.lines.find((l) => l.key === "kz81")!.amount, 0);
    assert.ok(!v.lines.some((l) => l.key === "kz48"));
  });
  it("Kz 81 steht immer da, Kz 86 nur bei Umsätzen zu 7 %", () => {
    const refs = (docs: ReportDocument[]) => computeVatReturn(docs, [receipt({})], q1, "SOLL").lines.map((l) => l.ref);
    assert.deepEqual(refs([]), ["Kz 81", "Kz 66"]);
    assert.deepEqual(refs([doc({ net: 1000 })]), ["Kz 81", "Kz 66"]);
    assert.deepEqual(refs([doc({ net: 1000 }), doc({ id: "d2", net: 200, rate: 7 })]), ["Kz 81", "Kz 86", "Kz 66"]);
  });
  it("Reverse Charge ins EU-Ausland → Kz 21, steuerfrei → Kz 48", () => {
    const rc = doc({ id: "rc", net: 300, groups: [{ category: "AE", rate: 0, base: 300, tax: 0 }], buyerCountryCode: "AT" });
    const ex = doc({ id: "ex", net: 50, groups: [{ category: "E", rate: 0, base: 50, tax: 0 }] });
    const v = computeVatReturn([rc, ex], [], q1, "SOLL");
    assert.equal(v.lines.find((l) => l.ref === "Kz 21")!.amount, 300);
    assert.equal(v.lines.find((l) => l.ref === "Kz 48")!.amount, 50);
  });
});

describe("Einnahmenüberschussrechnung", () => {
  const paidInvoice = doc({ net: 1000, payments: [{ id: "p1", date: "2026-03-20", amount: 1190 }] });
  it("Regelbesteuerung: Einnahmen netto + vereinnahmte USt, Ausgaben netto + Vorsteuer", () => {
    const e = computeIncomeStatement([paidInvoice], [receipt({})], q1, { smallBusiness: false, method: "IST" }, groupOf);
    assert.equal(e.income.find((l) => l.key === "taxable")!.amount, 1000);
    assert.equal(e.income.find((l) => l.key === "vat")!.amount, 190);
    assert.equal(e.expenses.find((l) => l.key === "acc-4930")!.amount, 100);
    assert.equal(e.expenses.find((l) => l.key === "vst")!.amount, 19);
    assert.equal(e.profit, 1190 - 119);
  });
  it("Kleinunternehmer: Ausgaben brutto, keine Vorsteuer-Zeile", () => {
    const ku = doc({ net: 1000, smallBusiness: true, payments: [{ id: "p1", date: "2026-03-20", amount: 1000 }] });
    const e = computeIncomeStatement([ku], [receipt({})], q1, { smallBusiness: true, method: "IST" }, groupOf);
    assert.equal(e.income[0].key, "ku");
    assert.equal(e.expenses.find((l) => l.key === "acc-4930")!.amount, 119);
    assert.ok(!e.expenses.some((l) => l.key === "vst"));
    assert.equal(e.profit, 881);
  });
  it("Zufluss/Abfluss: unbezahlte Rechnungen und Belege zählen nicht, Belege nach Zahlungsdatum", () => {
    const e = computeIncomeStatement([doc({ net: 500 })], [receipt({ paidAt: null }), receipt({ id: "r2", receiptDate: "2025-12-20", paidAt: "2026-01-05" })], q1, { smallBusiness: true, method: "IST" }, groupOf);
    assert.equal(e.totalIncome, 0);
    assert.equal(e.totalExpenses, 119);
    assert.equal(e.unpaidReceipts.length, 1);
  });
  it("Bewirtung: 70 % abzugsfähig, 30 % als Info", () => {
    const e = computeIncomeStatement([], [receipt({ account: "4650", net: 100, tax: 7, gross: 107 })], q1, { smallBusiness: true, method: "IST" }, groupOf);
    assert.equal(e.expenses.find((l) => l.key === "acc-4650")!.amount, 74.9);
    assert.equal(e.expenses.find((l) => l.key === "entertainment-nd")!.amount, 32.1);
    assert.equal(e.totalExpenses, 74.9);
  });
});

describe("Kleinunternehmer-Monitor", () => {
  it("misst vereinnahmte Entgelte je Jahr und warnt ab 80 %", () => {
    const d = doc({ net: 21_000, smallBusiness: true, payments: [{ id: "a", date: "2025-06-01", amount: 21_000 }, { id: "b", date: "2026-02-01", amount: 30_000 }] });
    const m = computeSmallBusinessMonitor([d], 2026);
    assert.equal(m.priorYear.revenue, 21_000);
    assert.equal(m.priorYear.state, "warn");
    assert.equal(m.currentYear.revenue, 30_000);
    assert.equal(m.currentYear.state, "ok");
    assert.equal(m.nextYearAtRisk, true);
  });
  it("Regelbesteuerte Rechnungen gehen netto ein", () => {
    const d = doc({ net: 1000, payments: [{ id: "a", date: "2026-02-01", amount: 1190 }] });
    assert.equal(computeSmallBusinessMonitor([d], 2026).currentYear.revenue, 1000);
    assert.equal(computeSmallBusinessMonitor([d], 2027).priorYear.revenue, 1000);
  });
});

it("Jahreszeitraum umfasst alle Monate", () => {
  assert.deepEqual([yearPeriod(2026).from, yearPeriod(2026).to], ["2026-01-01", "2026-12-31"]);
});

describe("EÜR mit Anlagen (AfA)", () => {
  const laptop = receipt({ id: "mac", net: 2000, tax: 380, gross: 2380, account: "0480", assetId: "a1", paidAt: "2026-02-10" });
  const asset = { id: "a1", name: "MacBook", acquiredAt: "2026-02-10", cost: 2000, usefulLifeMonths: 36 };

  it("Regelbesteuerung: Kaufpreis nicht als Ausgabe, AfA anteilig, Vorsteuer sofort", () => {
    const e = computeIncomeStatement([], [laptop, receipt({})], q1, { smallBusiness: false, method: "IST" }, groupOf, [asset]);
    const line = (k: string) => e.expenses.find((l) => l.key === k);
    assert.equal(line("acc-0480"), undefined);
    assert.equal(line("afa")!.amount, 111.11);
    assert.equal(line("afa")!.entries[0].href, "/anlagen#a1");
    assert.equal(line("vst")!.amount, 380 + 19);
    assert.equal(e.totalExpenses, 100 + 111.11 + 399);
  });

  it("Kleinunternehmer: Bemessung brutto, keine Vorsteuer", () => {
    const ku = { ...asset, cost: 2380 };
    const e = computeIncomeStatement([], [laptop], yearPeriod(2026), { smallBusiness: true, method: "IST" }, groupOf, [ku]);
    assert.equal(e.expenses.find((l) => l.key === "vst"), undefined);
    assert.equal(e.expenses.find((l) => l.key === "afa")!.amount, 727.22);
  });

  it("Computer voll im ersten Jahr; ohne Anlagen bleibt alles wie bisher", () => {
    const pc = { ...asset, usefulLifeMonths: 12, fullFirstYear: true };
    const e = computeIncomeStatement([], [laptop], yearPeriod(2026), { smallBusiness: false, method: "IST" }, groupOf, [pc]);
    assert.equal(e.expenses.find((l) => l.key === "afa")!.amount, 2000);
    const old = computeIncomeStatement([], [receipt({})], q1, { smallBusiness: false, method: "IST" }, groupOf);
    assert.equal(old.expenses.find((l) => l.key === "afa"), undefined);
  });
});

describe("EÜR: Abgang von Anlagen", () => {
  const base = { id: "a2", name: "Kamera", acquiredAt: "2025-01-01", cost: 1400, usefulLifeMonths: 84 };

  it("Entnahme: AfA bis zum Abgangsmonat, Restbuchwert als Ausgabe, Zeitwert als Einnahme", () => {
    const a = { ...base, disposedAt: "2026-03-15", disposalKind: "WITHDRAWAL" as const, disposalProceeds: 900 };
    const e = computeIncomeStatement([], [], yearPeriod(2026), { smallBusiness: true, method: "IST" }, groupOf, [a]);
    assert.equal(e.expenses.find((l) => l.key === "afa")!.amount, 50);
    assert.equal(e.expenses.find((l) => l.key === "asset-rest")!.amount, 1150);
    assert.equal(e.income.find((l) => l.key === "withdrawal")!.amount, 900);
  });

  it("Verkauf: nur Restbuchwert; der Erlös kommt über die Rechnung, nicht doppelt", () => {
    const a = { ...base, disposedAt: "2026-03-15", disposalKind: "SALE" as const, disposalProceeds: 900 };
    const e = computeIncomeStatement([], [], yearPeriod(2026), { smallBusiness: true, method: "IST" }, groupOf, [a]);
    assert.equal(e.income.find((l) => l.key === "withdrawal"), undefined);
    assert.equal(e.expenses.find((l) => l.key === "asset-rest")!.amount, 1150);
  });

  it("im Folgejahr nichts mehr", () => {
    const a = { ...base, disposedAt: "2026-03-15", disposalKind: "SCRAP" as const };
    const e = computeIncomeStatement([], [], yearPeriod(2027), { smallBusiness: true, method: "IST" }, groupOf, [a]);
    assert.equal(e.expenses.length, 0);
  });
});

describe("EÜR: Zahlungen ans Finanzamt (Zeile 59) und Erstattungen (Zeile 18)", () => {
  const regular = { smallBusiness: false, method: "IST" as const };
  const pay = (p: Partial<ReportVatPayment> & { paidAt: string }): ReportVatPayment => ({
    id: "z1", kind: "PAYMENT", amount: 500, periodKey: null, dueDate: null, assignedYear: null, note: null, ...p,
  });
  const y2026 = yearPeriod(2026);
  const y2027 = yearPeriod(2027);
  const stmt = (v: ReportVatPayment[], period = y2026, profile = regular) => computeIncomeStatement([], [], period, profile, groupOf, [], v);

  it("Zahlung zählt im Zahlungsjahr als Ausgabe (Zeile 59)", () => {
    const e = stmt([pay({ paidAt: "2026-05-10", periodKey: "2026-04", dueDate: "2026-05-10" })]);
    const line = e.expenses.find((l) => l.key === "vat-paid")!;
    assert.equal(line.amount, 500);
    assert.equal(line.ref, "Zeile 59");
    assert.equal(e.profit, -500);
  });

  it("Erstattung zählt als Einnahme (Zeile 18)", () => {
    const e = stmt([pay({ kind: "REFUND", amount: 320, paidAt: "2026-06-03", periodKey: "2026-05" })]);
    const line = e.income.find((l) => l.key === "vat-refund")!;
    assert.equal(line.amount, 320);
    assert.equal(line.ref, "Zeile 18");
    assert.equal(e.profit, 320);
  });

  it("10-Tage-Regel: Zahlung am 9. Januar für Dezember (fällig 10.1.) zählt zum Vorjahr", () => {
    const v = pay({ paidAt: "2027-01-09", periodKey: "2026-12", dueDate: "2027-01-10" });
    assert.deepEqual(vatPaymentYear(v), { year: 2026, rule: "ten-day" });
    assert.equal(stmt([v], y2026).totalExpenses, 500);
    assert.equal(stmt([v], y2027).totalExpenses, 0);
  });

  it("Zahlung am 10. Januar zählt noch zum Vorjahr, am 11. Januar nicht mehr", () => {
    const on10 = pay({ paidAt: "2027-01-10", periodKey: "2026-12", dueDate: "2027-01-10" });
    const on11 = pay({ paidAt: "2027-01-11", periodKey: "2026-12", dueDate: "2027-01-10" });
    assert.equal(vatPaymentYear(on10).year, 2026);
    assert.deepEqual(vatPaymentYear(on11), { year: 2027, rule: "paid" });
    assert.equal(stmt([on11], y2027).totalExpenses, 500);
    assert.equal(stmt([on11], y2026).totalExpenses, 0);
  });

  it("Dauerfristverlängerung: Dezember fällig am 10.2. → Zahlung am 9.1. zählt im neuen Jahr", () => {
    const dec = pay({ paidAt: "2027-01-09", periodKey: "2026-12", dueDate: "2027-02-10" });
    assert.deepEqual(vatPaymentYear(dec), { year: 2027, rule: "paid" });
    // November (fällig 10.1.) gehört dagegen weiter zum Vorjahr
    const nov = pay({ paidAt: "2027-01-08", periodKey: "2026-11", dueDate: "2027-01-10" });
    assert.equal(vatPaymentYear(nov).year, 2026);
  });

  it("Zahlung im Januar für einen Zeitraum des laufenden Jahres bleibt im Zahlungsjahr", () => {
    assert.equal(vatPaymentYear(pay({ paidAt: "2027-01-08", periodKey: "2027-01", dueDate: "2027-01-10" })).year, 2027);
  });

  it("Erstattungen folgen der 10-Tage-Regel ebenfalls (Zeile 18 verweist darauf)", () => {
    assert.deepEqual(vatPaymentYear(pay({ kind: "REFUND", paidAt: "2027-01-05", periodKey: "2026-12", dueDate: "2027-01-10" })), { year: 2026, rule: "ten-day" });
    assert.equal(vatPaymentYear(pay({ kind: "REFUND", paidAt: "2027-01-12", periodKey: "2026-12", dueDate: "2027-01-10" })).year, 2027);
    const r = pay({ kind: "REFUND", amount: 300, paidAt: "2027-01-05", periodKey: "2026-12", dueDate: "2027-01-10" });
    assert.equal(stmt([r], y2026).totalIncome, 300);
    assert.equal(stmt([r], y2027).totalIncome, 0);
  });

  it("von Hand gesetztes Zuordnungsjahr geht vor", () => {
    const v = pay({ paidAt: "2027-01-09", periodKey: "2026-12", dueDate: "2027-01-10", assignedYear: 2027 });
    assert.deepEqual(vatPaymentYear(v), { year: 2027, rule: "manual" });
    assert.equal(stmt([v], y2027).totalExpenses, 500);
  });

  it("Kleinunternehmer: unverändert, Zahlungen bleiben unberücksichtigt", () => {
    const e = stmt([pay({ paidAt: "2026-05-10" }), pay({ id: "z2", kind: "REFUND", paidAt: "2026-06-03" })], y2026, { smallBusiness: true, method: "IST" });
    assert.ok(!e.expenses.some((l) => l.key === "vat-paid"));
    assert.ok(!e.income.some((l) => l.key === "vat-refund"));
    assert.equal(e.profit, 0);
  });

  it("Quartalsansicht: Zahlung zählt im Quartal ihres Zuordnungsdatums", () => {
    const v = pay({ paidAt: "2026-02-05", periodKey: "2025-Q4", dueDate: "2026-02-10" });
    assert.equal(stmt([v], quarterPeriod(2026, 1)).totalExpenses, 500);
    assert.equal(stmt([v], quarterPeriod(2026, 2)).totalExpenses, 0);
  });
});

describe("Einkäufe mit Reverse Charge (§ 13b UStG)", () => {
  const eu = receipt({ id: "eu", net: 100.5, tax: 0, gross: 100.5, reverseCharge: "EU" });
  const us = receipt({ id: "us", net: 20, tax: 0, gross: 20, reverseCharge: "NON_EU" });
  const amounts = (rs: ReportReceipt[]) => Object.fromEntries(computeVatReturn([], rs, q1, "IST").lines.map((l) => [l.key, l.amount]));

  it("meldet Grundlage und Steuer und zieht dieselbe Steuer als Vorsteuer ab", () => {
    const v = computeVatReturn([doc({ net: 1000 })], [receipt({}), eu, us], q1, "SOLL");
    const kz = Object.fromEntries(v.lines.map((l) => [l.key, l.amount]));
    assert.deepEqual(kz, { kz81: 1000, kz46: 100, kz47: 19.1, kz84: 20, kz85: 3.8, kz66: 19, kz67: 22.9 });
    assert.equal(v.payable, 171);
  });
  it("rundet erst auf der Summe", () => {
    const small = (id: string) => ({ ...eu, id, net: 0.13, gross: 0.13 });
    assert.equal(amounts([small("a"), small("b"), small("c")]).kz47, 0.07);
  });
  it("ohne Angabe oder außerhalb des Zeitraums steht nichts davon in der Voranmeldung", () => {
    assert.deepEqual(amounts([{ ...eu, reverseCharge: null }, { ...us, receiptDate: "2027-01-01" }]), { kz81: 0, kz66: 0 });
  });
});

describe("EÜR-Zeilen je Jahr", () => {
  it("Vordruck 2026 hat bei den Ausgaben eine Zeile mehr als 2025", () => {
    assert.deepEqual(euerVatRows(2025), { inputTax: 57, paid: 58, refunded: 18 });
    assert.deepEqual(euerVatRows(2026), { inputTax: 58, paid: 59, refunded: 18 });
  });
});
