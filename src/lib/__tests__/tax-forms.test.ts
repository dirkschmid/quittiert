import { describe, expect, it } from "vitest";
import { yearPeriod } from "../periods";
import { computeIncomeStatement, computeVatReturn, taxGroups, type ReportDocument, type ReportReceipt } from "../reports";
import { canonicalAccount, EXPENSE_ACCOUNTS } from "../skr03";
import { ACCOUNT_ROWS, euerForm, euerRow, fieldCopy, missingVatPeriods, prepaidVat, returnDeadline, vatForm, type FormGroup } from "../tax-forms";

const groupOf = (code: string | null) => ({ code: code ?? "ohne", label: code ?? "Ohne Kategorie" });
const profile = { smallBusiness: false, method: "IST" } as const;
const receipt = (id: string, account: string | null, net: number, p: Partial<ReportReceipt> = {}): ReportReceipt => ({
  id, supplierName: id, receiptNumber: null, receiptDate: "2026-03-05", paidAt: "2026-03-06", net, tax: 0, gross: net, account, accountLabel: account, ...p,
});
const doc = (id: string, category: "S" | "AE" | "E", rate: number, net: number, country = "DE"): ReportDocument => {
  const groups = taxGroups([{ category, rate, lineNet: net }], false);
  const tax = groups.reduce((s, g) => s + g.tax, 0);
  return { id, number: id, type: "INVOICE", issueDate: "2026-03-01", buyerName: "Kunde", buyerCountryCode: country, smallBusiness: false, netTotal: net, taxTotal: tax, grossTotal: net + tax, groups, payments: [{ id: `p-${id}`, date: "2026-04-01", amount: net + tax }] };
};
const statement = (receipts: ReportReceipt[], docs: ReportDocument[] = [], year = 2026) => computeIncomeStatement(docs, receipts, yearPeriod(year), profile, groupOf);
const find = (groups: FormGroup[], row: number) => groups.flatMap((g) => g.rows).find((r) => r.row === row);

describe("Anlage EÜR", () => {
  it("jede wählbare Kategorie hat eine Zeile", () => {
    const special = ["4650", "4630"];
    expect(EXPENSE_ACCOUNTS.map((a) => canonicalAccount(a.code)).filter((c) => !ACCOUNT_ROWS[c] && !special.includes(c))).toEqual([]);
  });
  it("2025 stehen die Ausgaben eine Zeile höher, Waren in Zeile 27", () => {
    expect([29, 30, 44, 61, 76].map((r) => euerRow(2026, r))).toEqual([29, 30, 44, 61, 76]);
    expect([29, 30, 44, 61, 76].map((r) => euerRow(2025, r))).toEqual([27, 29, 43, 60, 75]);
  });
  it("fasst Kategorien derselben Zeile zusammen, Summe der Zeilen = Summe der EÜR", () => {
    const s = statement([receipt("a", "4930", 10.1), receipt("b", "4940", 20.2), receipt("c", "4964", 5, { tax: 0.95, gross: 5.95 }), receipt("d", null, 7), receipt("e", "4650", 100), receipt("f", "4630", 30)], [doc("RE-1", "S", 19, 1000)]);
    const f = euerForm(s, 2026);
    expect(find(f.groups, 52)).toMatchObject({ fields: [{ amount: 30.3 }] });
    expect(find(f.groups, 52)!.entries).toHaveLength(2);
    expect(find(f.groups, 58)!.fields[0].amount).toBe(0.95);
    expect(find(f.groups, 61)!.hint).toContain("ohne Kategorie");
    expect(find(f.groups, 64)).toMatchObject({ fields: [{ label: "abziehbar", amount: 70 }, { label: "nicht abziehbar", amount: 30 }] });
    expect(find(f.groups, 64)!.entries).toHaveLength(1);
    const total = (g: FormGroup) => Math.round(g.rows.flatMap((r) => r.fields).filter((x) => x.label !== "nicht abziehbar").reduce((sum, x) => sum + x.amount, 0) * 100) / 100;
    expect(total(f.groups[0])).toBe(f.totalIncome.fields[0].amount);
    expect(total(f.groups[1])).toBe(f.totalExpenses.fields[0].amount);
  });
  it("trennt Fahrten mit dem eigenen Auto von Bahn und Taxi", () => {
    const f = euerForm(statement([receipt("bahn", "4673", 50), receipt("auto", "4673", 30)]), 2026, new Set(["auto"]));
    expect(find(f.groups, 71)!.fields[0].amount).toBe(50);
    expect(find(f.groups, 72)!.fields[0].amount).toBe(30);
  });
});

describe("Umsatzsteuererklärung", () => {
  const docs = [doc("RE-1", "S", 19, 1000.6), doc("RE-2", "AE", 0, 500, "AT"), doc("RE-3", "E", 0, 80)];
  const receipts = [receipt("vst", "4930", 100, { tax: 19, gross: 119 }), receipt("eu", "4964", 50, { reverseCharge: "EU" }), receipt("us", "4964", 20, { reverseCharge: "NON_EU" })];
  const v = computeVatReturn(docs, receipts, yearPeriod(2026), "IST");

  it("ordnet jede Kennziffer einer Zeile zu", () => {
    const f = vatForm(v, 2026, []);
    expect(find(f.groups, 24)!.fields).toEqual([{ label: undefined, amount: 1000, whole: true }]);
    expect(find(f.groups, 52)!.fields[0].amount).toBe(80);
    expect(find(f.groups, 71)!.fields).toEqual([{ label: "Betrag", amount: 50, whole: true }, { label: "Steuer", amount: 9.5 }]);
    expect(find(f.groups, 73)!.fields[1].amount).toBe(3.8);
    expect(find(f.groups, 80)!.fields[0].amount).toBe(500);
    expect(find(f.groups, 85)!.fields[0].amount).toBe(19);
    expect(find(f.groups, 89)!.fields[0].amount).toBe(13.3);
  });
  it("zieht die abgegebenen Voranmeldungen ab", () => {
    const f = vatForm(v, 2026, [{ periodKey: "2026-01", payable: 200 }, { periodKey: "2025-12", payable: 999 }]);
    expect(f.result.map((r) => r.fields[0].amount)).toEqual([171, 200, -29]);
    expect(f.result[2].label).toBe("Erstattungsanspruch");
  });
  it("zählt Quartal und Monate nicht doppelt", () => {
    const months = ["01", "02", "03"].map((m) => ({ periodKey: `2026-${m}`, payable: 10 }));
    const quarters = [{ periodKey: "2026-Q1", payable: 31 }, { periodKey: "2026-Q2", payable: 5 }];
    expect(prepaidVat([...months, ...quarters], 2026)).toBe(35);
    expect(prepaidVat([months[0], ...quarters], 2026)).toBe(36);
    expect(prepaidVat(months, 2026)).toBe(30);
  });
  it("Quartal und Monate decken sich gegenseitig ab", () => {
    expect(missingVatPeriods(["2026-03", "2026-04"], ["2026-Q1"])).toEqual(["2026-04"]);
    expect(missingVatPeriods(["2026-Q3", "2026-Q4"], ["2026-07", "2026-08", "2026-09", "2026-10"])).toEqual(["2026-Q4"]);
  });
});

it("Kopierwert ohne Tausenderpunkt", () => {
  expect(fieldCopy({ amount: 12345.6 })).toBe("12345,60");
  expect(fieldCopy({ amount: 12345, whole: true })).toBe("12345");
});

it("Frist rutscht vom Wochenende auf den Montag", () => {
  expect([2025, 2026, 2027, 2021].map(returnDeadline)).toEqual(["2026-07-31", "2027-08-02", "2028-07-31", "2022-08-01"]);
});
