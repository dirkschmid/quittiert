import "server-only";
import { db } from "@/lib/db";
import { toDateInput, todayInput } from "@/lib/dates";
import {
  customerRanking,
  expenseBreakdown,
  paymentBehaviour,
  projectRates,
  quoteBilling,
  quoteFunnel,
  type AnInvoice,
  type AnQuote,
  type AnReceipt,
  type AnTime,
  type CustomerRanking,
  type ExpenseBreakdown,
  type PaymentBehaviour,
  type ProjectRow,
  type QuoteBilling,
  type QuoteFunnel,
} from "@/lib/analytics";
import type { Period } from "@/lib/periods";
import { previousYearPeriod } from "@/lib/reports";
import { loadReceipts } from "./queries";

export type AnalyticsData = {
  customers: CustomerRanking & { behaviour: Record<string, PaymentBehaviour> };
  projects: ProjectRow[];
  quotes: QuoteBilling[];
  funnel: QuoteFunnel;
  expenses: ExpenseBreakdown;
  /** Vergleichszeitraum, z. B. „Jahr 2025“ */
  prevLabel: string;
  year: number;
};

/** Daten für den Reiter „Auswertungen“. Keine eigenen Tabellen: alles aus Rechnungen, Angeboten, Zeiten und Belegen. */
export async function loadAnalytics(period: Period, smallBusiness: boolean): Promise<AnalyticsData> {
  const [docs, quoteRows, timeRows, receipts] = await Promise.all([
    db.document.findMany({
      where: {
        type: { in: ["INVOICE", "CANCELLATION"] },
        finalizedAt: { not: null },
        status: { not: "DRAFT" },
      },
      select: {
        id: true,
        number: true,
        type: true,
        status: true,
        issueDate: true,
        dueDate: true,
        customerId: true,
        buyerName: true,
        netTotal: true,
        grossTotal: true,
        sourceDocumentId: true,
        sourceDocument: { select: { type: true } },
        payments: { select: { paymentDate: true, amount: true } },
      },
    }),
    db.document.findMany({
      where: { type: "QUOTE", finalizedAt: { not: null } },
      select: {
        id: true,
        number: true,
        subject: true,
        buyerName: true,
        issueDate: true,
        status: true,
        netTotal: true,
        acceptedAt: true,
        rejectionReason: true,
      },
    }),
    db.timeEntry.findMany({
      where: { projectId: { not: null } },
      select: {
        projectId: true,
        date: true,
        durationMinutes: true,
        billable: true,
        invoiceId: true,
        project: {
          select: { name: true, customer: { select: { companyName: true } } },
        },
      },
    }),
    loadReceipts(),
  ]);

  const invoices: AnInvoice[] = docs.map((d) => ({
    id: d.id,
    number: d.number ?? "–",
    type: d.type as AnInvoice["type"],
    issueDate: toDateInput(d.issueDate),
    dueDate: d.dueDate ? toDateInput(d.dueDate) : null,
    customerKey: d.customerId ?? `name:${(d.buyerName ?? "").trim().toLowerCase()}`,
    customerName: d.buyerName ?? "Ohne Kunde",
    net: d.netTotal.toNumber(),
    gross: d.grossTotal.toNumber(),
    payments: d.payments.map((p) => ({
      date: toDateInput(p.paymentDate),
      amount: p.amount.toNumber(),
    })),
    cancelled: d.status === "CANCELLED",
    quoteId: d.type === "INVOICE" && d.sourceDocument?.type === "QUOTE" ? d.sourceDocumentId : null,
  }));
  const quotes: AnQuote[] = quoteRows.map((q) => ({
    id: q.id,
    number: q.number ?? "–",
    subject: q.subject ?? "",
    customerName: q.buyerName ?? "",
    issueDate: toDateInput(q.issueDate),
    status: q.status,
    net: q.netTotal.toNumber(),
    decidedAt: q.acceptedAt && (q.status === "ACCEPTED" || q.status === "REJECTED") ? toDateInput(q.acceptedAt) : null,
    rejectionReason: q.rejectionReason,
  }));
  const times: AnTime[] = timeRows.map((t) => ({
    projectId: t.projectId!,
    projectName: t.project?.name ?? "Projekt",
    customerName: t.project?.customer.companyName ?? "",
    date: toDateInput(t.date),
    minutes: t.durationMinutes,
    billable: t.billable,
    invoiceId: t.invoiceId,
  }));
  // Wie in der EÜR: Kleinunternehmer brutto, sonst netto; Anlagen zählen hier mit dem Kaufpreis (nach Belegdatum)
  const expenseRows: AnReceipt[] = receipts
    .filter((r) => r.receiptDate)
    .map((r) => ({
      id: r.id,
      supplier: r.supplierName,
      category: r.accountLabel ?? "Ohne Kategorie",
      date: r.receiptDate!,
      amount: smallBusiness ? r.gross : r.net,
    }));

  const prev = previousYearPeriod(period);
  const year = Number(period.from.slice(0, 4));
  return {
    customers: {
      ...customerRanking(invoices, period, prev),
      behaviour: Object.fromEntries(paymentBehaviour(invoices, todayInput())),
    },
    projects: projectRates(times, invoices, period),
    quotes: quoteBilling(quotes, invoices, period),
    funnel: quoteFunnel(quotes, year),
    expenses: expenseBreakdown(expenseRows, period, prev),
    prevLabel: prev.label,
    year,
  };
}
