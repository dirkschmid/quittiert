import type { IncomeStatement } from "@/lib/reports";
import { COMPARE_FROM_DAY } from "./constants";
import type { DashboardData } from "./types";

const r2 = (v: number) => Math.round(v * 100) / 100;
const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/**
 * Verfügbares Netto = EÜR-Überschuss − Steuer-Rücklage − im Überschuss enthaltene Umsatzsteuer.
 * Die enthaltene USt ist vereinnahmte USt (EÜR Zeile 17) minus gezahlte Vorsteuer (Zeile 57), abzüglich dessen, was schon ans
 * Finanzamt gezahlt (Zeile 58) bzw. von dort erstattet (Zeile 18) wurde. Sie folgt dem Zufluss
 * wie die EÜR selbst und passt deshalb bei Ist und Soll und nach einem Wechsel in die Kleinunternehmerregelung.
 */
export function availableNet(input: { statement: IncomeStatement; reserve: number; reservePercent: number; smallBusiness: boolean; year: number }): DashboardData["available"] {
  const { statement, reserve, reservePercent, smallBusiness, year } = input;
  const vatReceived = statement.income.find((l) => l.key === "vat")?.amount ?? 0;
  const inputTaxPaid = statement.expenses.find((l) => l.key === "vst")?.amount ?? 0;
  // Schon ans Finanzamt gezahlte USt steckt bereits im geringeren Überschuss (Zeile 58), erstattete im höheren (Zeile 18):
  // Offen ist nur, was noch nicht gezahlt wurde. Sonst zählte eine bezahlte Zahllast doppelt.
  const vatPaid = statement.expenses.find((l) => l.key === "vat-paid")?.amount ?? 0;
  const vatRefunded = statement.income.find((l) => l.key === "vat-refund")?.amount ?? 0;
  const vat = r2(vatReceived - inputTaxPaid - vatPaid + vatRefunded);
  const effectiveReserve = reservePercent > 0 ? reserve : 0;
  return {
    year,
    profit: statement.profit,
    reserve: effectiveReserve,
    reservePercent: Math.max(0, reservePercent),
    vat,
    amount: r2(statement.profit - effectiveReserve - vat),
    smallBusiness,
  };
}

/**
 * Netto-Umsatz des Vormonats bis zum selben Tag (Rechnungsdatum), am Monatsletzten der ganze Vormonat.
 * null in den ersten Tagen des Monats: Die Basis ist dann zu klein für eine sinnvolle Prozentzahl.
 */
export function prevMonthNetToDate(invoices: { issueDate: Date; net: number }[], now: Date): number | null {
  const day = now.getDate();
  if (day < COMPARE_FROM_DAY) return null;
  const prevKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const upTo = day === lastDay ? 31 : day;
  return r2(invoices.filter((i) => monthKey(i.issueDate) === prevKey && i.issueDate.getDate() <= upTo).reduce((s, i) => s + i.net, 0));
}
