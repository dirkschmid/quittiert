"use server";

import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { suggestMatches, type IncomingTransaction, type MatchSuggestion } from "@/lib/payment-matching";

/**
 * Schnittstelle für den Bankabgleich: schlägt zu einem Zahlungseingang passende offene Rechnungen vor
 * (Volltilgung, Teilzahlung oder Überzahlung). Verbucht wird anschließend über
 * recordPayment(documentId, { …, bankTransactionId }) – ein Bankumsatz kann nur einmal verbucht werden.
 */
export async function suggestPaymentMatches(tx: IncomingTransaction): Promise<MatchSuggestion[]> {
  const invoices = await db.document.findMany({
    where: { type: "INVOICE", status: { in: ["OPEN", "PARTIALLY_PAID", "OVERDUE"] }, number: { not: null } },
    select: { id: true, number: true, buyerName: true, grossTotal: true, paidAmount: true, issueDate: true },
  });
  return suggestMatches(
    tx,
    invoices.map((i) => ({
      id: i.id,
      number: i.number!,
      buyerName: i.buyerName ?? "",
      gross: i.grossTotal.toNumber(),
      open: Math.round((i.grossTotal.toNumber() - i.paidAmount.toNumber()) * 100) / 100,
      issueDate: toDateInput(i.issueDate),
    })),
  );
}
