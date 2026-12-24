import "server-only";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { openItemsAt, type OpenItemInvoice, type OpenItemReceipt, type OpenItems } from "@/lib/open-items";
import { yearPeriod } from "@/lib/periods";
import { computeIncomeStatement } from "@/lib/reports";
import { missingReceipts, STREAK } from "@/lib/expected-receipts";
import { buildYearClose, MANUAL_CHECKS, vatPeriodKeys, type ManualCheckId, type YearClose } from "@/lib/year-close";
import { getCompanySettings } from "@/features/settings/queries";
import { suggestedDays } from "@/features/home-office/queries";
import { filingDeviations } from "./filings";
import { groupOf, loadAssets, loadDocuments, loadHomeOffice, loadReceipts, loadVatPayments } from "./queries";

/** Offene Posten zu einem Stichtag aus Rechnungen, Stornos, Zahlungen und verbuchten Belegen. */
export async function loadOpenItems(cutoff: string): Promise<OpenItems> {
  const [docs, receipts] = await Promise.all([
    db.document.findMany({
      where: { type: { in: ["INVOICE", "CANCELLATION"] }, finalizedAt: { not: null }, status: { not: "DRAFT" } },
      select: { id: true, type: true, number: true, issueDate: true, dueDate: true, buyerName: true, grossTotal: true, sourceDocumentId: true, payments: { select: { paymentDate: true, amount: true } } },
    }),
    db.receipt.findMany({ where: { status: "BOOKED" }, select: { id: true, supplierName: true, receiptNumber: true, receiptDate: true, paidAt: true, grossAmount: true } }),
  ]);
  // Stornorechnung hebt ihre Rechnung ab ihrem eigenen Datum auf
  const cancelledOn = new Map(docs.filter((d) => d.type === "CANCELLATION" && d.sourceDocumentId).map((d) => [d.sourceDocumentId!, toDateInput(d.issueDate)]));
  const invoices: OpenItemInvoice[] = docs
    .filter((d) => d.type === "INVOICE")
    .map((d) => ({
      id: d.id,
      number: d.number ?? "–",
      issueDate: toDateInput(d.issueDate),
      dueDate: d.dueDate ? toDateInput(d.dueDate) : null,
      buyerName: d.buyerName ?? "",
      gross: d.grossTotal.toNumber(),
      payments: d.payments.map((p) => ({ date: toDateInput(p.paymentDate), amount: p.amount.toNumber() })),
      cancelledOn: cancelledOn.get(d.id) ?? null,
    }));
  const open: OpenItemReceipt[] = receipts.map((r) => ({
    id: r.id,
    supplierName: r.supplierName ?? "Unbekannter Lieferant",
    receiptNumber: r.receiptNumber,
    receiptDate: r.receiptDate ? toDateInput(r.receiptDate) : null,
    paidAt: r.paidAt ? toDateInput(r.paidAt) : null,
    gross: r.grossAmount?.toNumber() ?? 0,
  }));
  return openItemsAt(invoices, open, cutoff);
}

export type YearCloseData = YearClose & {
  closedAt: string | null;
  smallBusiness: boolean;
  /** Berater- und Mandantennummer eingetragen (DATEV-Export möglich) */
  datevConfigured: boolean;
  figures: { income: number; expenses: number; profit: number };
  openItems: { receivables: number; payables: number; count: number };
};

export const parseManual = (json: string | null | undefined): ManualCheckId[] => {
  try {
    const v = JSON.parse(json ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is ManualCheckId => (MANUAL_CHECKS as readonly string[]).includes(x)) : [];
  } catch {
    return [];
  }
};

/** Alles für die Seite „Jahresabschluss“ und die Karte im Dashboard. */
export async function loadYearClose(year: number): Promise<YearCloseData> {
  const start = new Date(year, 0, 1, 0, 0, 0);
  const end = new Date(year, 11, 31, 23, 59, 59);
  const inYear = { gte: start, lte: end };
  const receiptInYear = { OR: [{ receiptDate: inYear }, { receiptDate: null, createdAt: inYear }] };
  const lookback = new Date(year, -STREAK, 1);
  const [company, stored, inbox, clarify, imports, unmatched, drafts, timeTotal, timeOpen, filings, yearReceipts, earlierDoc, earlierReceipt, contributions] = await Promise.all([
    getCompanySettings(),
    db.yearClose.findUnique({ where: { year } }),
    db.receipt.count({ where: { status: "INBOX", ...receiptInYear } }),
    db.receipt.count({ where: { status: "CLARIFY", ...receiptInYear } }),
    db.bankImport.count(),
    db.bankTransaction.count({ where: { status: "UNMATCHED", date: inYear } }),
    db.document.count({ where: { type: "INVOICE", status: "DRAFT", issueDate: inYear } }),
    db.timeEntry.count({ where: { billable: true, date: inYear } }),
    db.timeEntry.aggregate({ where: { billable: true, invoiced: false, date: inYear }, _sum: { durationMinutes: true } }),
    db.vatFiling.findMany({ where: { periodKey: { startsWith: `${year}-` } }, select: { periodKey: true }, distinct: ["periodKey"] }),
    db.receipt.findMany({ where: { receiptDate: { gte: lookback, lte: end } }, select: { supplierName: true, receiptDate: true, skr03Account: true } }),
    // Erstes Jahr: nichts Geschäftliches aus den Jahren davor
    db.document.findFirst({ where: { issueDate: { lt: start } }, select: { id: true } }),
    db.receipt.findFirst({ where: { receiptDate: { lt: start } }, select: { id: true } }),
    db.asset.count({ where: { kind: "CONTRIBUTION", acquiredAt: inYear } }),
  ]);
  // Monate des Jahres bis einschließlich Vormonat (der laufende Monat ist noch nicht vorbei)
  const now = new Date();
  const lastMonth = year < now.getFullYear() ? 12 : now.getMonth();
  const months = Array.from({ length: lastMonth }, (_, m) => `${year}-${String(m + 1).padStart(2, "0")}`);
  const missing = missingReceipts(yearReceipts.map((r) => ({ supplier: r.supplierName, date: toDateInput(r.receiptDate!), account: r.skr03Account })), months);
  const smallBusiness = company ? company.isSmallBusiness : true;
  const [docs, receipts, assets, vatPayments, homeOffice, homeOfficeOpen] = await Promise.all([loadDocuments(), loadReceipts(), loadAssets(), loadVatPayments(), loadHomeOffice(), suggestedDays(year)]);
  const deviations = smallBusiness ? [] : await filingDeviations(docs, receipts);
  const statement = computeIncomeStatement(docs, receipts, yearPeriod(year), { smallBusiness, method: company?.taxationMethod ?? "IST" }, groupOf, assets, vatPayments, homeOffice);
  const open = await loadOpenItems(`${year}-12-31`);

  const close = buildYearClose({
    year,
    inbox,
    clarify,
    bankUnmatched: imports > 0 ? unmatched : null,
    drafts,
    openMinutes: timeTotal > 0 ? (timeOpen._sum.durationMinutes ?? 0) : null,
    vat: smallBusiness
      ? null
      : { expected: vatPeriodKeys(year, company?.vatPeriod === "QUARTERLY" ? "QUARTERLY" : "MONTHLY"), filed: filings.map((f) => f.periodKey), deviating: deviations.map((d) => d.period.key) },
    homeOffice: homeOfficeOpen.length || homeOffice.days.some((d) => d.startsWith(`${year}-`)) ? homeOfficeOpen.length : null,
    manual: parseManual(stored?.manual),
    missing,
    firstYear: earlierDoc || earlierReceipt ? null : { contributions },
  });
  return {
    ...close,
    closedAt: stored?.closedAt?.toISOString() ?? null,
    smallBusiness,
    datevConfigured: !!(company?.datevConsultantNumber && company?.datevClientNumber),
    figures: { income: statement.totalIncome, expenses: statement.totalExpenses, profit: statement.profit },
    openItems: { receivables: open.totalReceivables, payables: open.totalPayables, count: open.receivables.length + open.payables.length },
  };
}
