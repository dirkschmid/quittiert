import "server-only";

import { db } from "@/lib/db";
import { paymentBehaviour, type AnInvoice } from "@/lib/analytics";
import { toDateInput, todayInput } from "@/lib/dates";
import { effectiveStatus, isOverdue } from "@/features/documents/status";
import type { DocumentStatusValue } from "@/features/documents/types";

import { groupHistory, type HistoryGroup } from "./history-groups";

export type CustomerHistory = {
  /** In Rechnung gestellt (netto) im laufenden Jahr, Stornos gegengerechnet */
  netThisYear: number;
  open: number;
  overdue: number;
  overdueCount: number;
  avgPayDays: number | null;
  invoiceCount: number;
  quoteCount: number;
  /** Dokumente nach Stand gruppiert, ersetzte Fassungen zusammengefasst */
  groups: HistoryGroup[];
  /** Suchbegriff für die Listen (Rechnungen, Angebote), dort nach diesem Kunden vorbelegt */
  search: string;
};

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** Verlauf für die Kundenseite: ein paar Zahlen und die Angebote und Rechnungen nach Stand (history-groups.ts). */
export async function getCustomerHistory(customerId: string): Promise<CustomerHistory | null> {
  if (typeof customerId !== "string" || !customerId) return null;
  const customer = await db.customer.findUnique({ where: { id: customerId }, select: { companyName: true, contactName: true } });
  if (!customer) return null;
  const docs = await db.document.findMany({
    where: { customerId, type: { in: ["QUOTE", "INVOICE", "CANCELLATION"] } },
    orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    select: {
      id: true, type: true, number: true, status: true, issueDate: true, dueDate: true, finalizedAt: true,
      grossTotal: true, netTotal: true, paidAmount: true, buyerName: true, subject: true, validUntil: true, supersedesId: true,
      project: { select: { name: true } },
      payments: { select: { paymentDate: true, amount: true } },
    },
  });
  const now = new Date();
  const year = String(now.getFullYear());
  let netThisYear = 0;
  let open = 0;
  let overdue = 0;
  let overdueCount = 0;
  const forBehaviour: AnInvoice[] = [];
  for (const d of docs) {
    if (d.type === "QUOTE" || !d.finalizedAt || d.status === "DRAFT") continue;
    const issue = toDateInput(d.issueDate);
    if (issue.startsWith(year)) netThisYear = r2(netThisYear + d.netTotal.toNumber());
    if (d.type !== "INVOICE" || d.status === "CANCELLED") continue;
    const rest = r2(d.grossTotal.toNumber() - d.paidAmount.toNumber());
    if (rest >= 0.01) {
      open = r2(open + rest);
      if (isOverdue("INVOICE", d.status as DocumentStatusValue, d.dueDate, now)) {
        overdue = r2(overdue + rest);
        overdueCount++;
      }
    }
    forBehaviour.push({
      id: d.id, number: d.number ?? "", type: "INVOICE", issueDate: issue, dueDate: d.dueDate ? toDateInput(d.dueDate) : null,
      customerKey: customerId, customerName: "", net: d.netTotal.toNumber(), gross: d.grossTotal.toNumber(),
      payments: d.payments.map((p) => ({ date: toDateInput(p.paymentDate), amount: p.amount.toNumber() })), cancelled: false, quoteId: null,
    });
  }
  const behaviour = paymentBehaviour(forBehaviour, todayInput()).get(customerId);
  const finalized = docs.filter((d) => d.status !== "DRAFT");
  return {
    netThisYear,
    open,
    overdue,
    overdueCount,
    avgPayDays: behaviour?.avgDays ?? null,
    invoiceCount: finalized.filter((d) => d.type === "INVOICE").length,
    quoteCount: finalized.filter((d) => d.type === "QUOTE").length,
    groups: groupHistory(
      docs.map((d) => ({
        id: d.id,
        type: d.type as "QUOTE" | "INVOICE" | "CANCELLATION",
        status: effectiveStatus(d.type, d.status as DocumentStatusValue, d.dueDate, now),
        number: d.number,
        subject: d.subject,
        issueDate: d.issueDate.toISOString(),
        dueDate: d.dueDate?.toISOString() ?? null,
        validUntil: d.validUntil?.toISOString() ?? null,
        gross: d.grossTotal.toNumber(),
        project: d.project?.name ?? null,
        supersedesId: d.supersedesId,
      })),
    ),
    search: customer.companyName ?? customer.contactName ?? docs[0]?.buyerName ?? "",
  };
}
