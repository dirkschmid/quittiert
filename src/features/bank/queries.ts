import "server-only";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { suggestMatches, type MatchTarget } from "@/lib/payment-matching";
import { filedPeriods } from "@/lib/server/change-log";
import { getCompanySettings } from "@/features/settings/queries";
import { looksLikeTaxOffice } from "@/lib/tax-office";

/** Offene Rechnungen (Restbetrag > 0) und unbezahlte Belege als Zuordnungsziele. */
export async function loadOpenTargets(): Promise<MatchTarget[]> {
  const [invoices, receipts] = await Promise.all([
    db.document.findMany({
      where: { type: "INVOICE", status: { in: ["OPEN", "PARTIALLY_PAID", "OVERDUE"] }, number: { not: null } },
      select: { id: true, number: true, buyerName: true, grossTotal: true, paidAmount: true, issueDate: true },
    }),
    db.receipt.findMany({
      where: { paidAt: null, grossAmount: { not: null }, status: { in: ["BOOKED", "INBOX", "CLARIFY"] } },
      select: { id: true, receiptNumber: true, supplierName: true, grossAmount: true, receiptDate: true, createdAt: true, supplierIban: true },
    }),
  ]);
  return [
    ...invoices.map((i) => ({
      type: "INVOICE" as const,
      id: i.id,
      number: i.number,
      name: i.buyerName ?? "",
      gross: i.grossTotal.toNumber(),
      open: Math.round((i.grossTotal.toNumber() - i.paidAmount.toNumber()) * 100) / 100,
      date: toDateInput(i.issueDate),
    })),
    ...receipts.map((r) => ({
      type: "RECEIPT" as const,
      id: r.id,
      number: r.receiptNumber,
      name: r.supplierName ?? "",
      gross: r.grossAmount!.toNumber(),
      open: r.grossAmount!.toNumber(),
      date: toDateInput(r.receiptDate ?? r.createdAt),
      iban: r.supplierIban,
    })),
  ].filter((t) => t.open > 0);
}

export async function getReconciliationData() {
  const company = await getCompanySettings();
  const vatRelevant = !!company && !company.isSmallBusiness;
  const [rows, targets, imports, vatRows, filed] = await Promise.all([
    db.bankTransaction.findMany({
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: {
        document: { select: { id: true, number: true, buyerName: true, grossTotal: true, status: true } },
        receipt: { select: { id: true, receiptNumber: true, supplierName: true, grossAmount: true } },
      },
    }),
    loadOpenTargets(),
    db.bankImport.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
    vatRelevant ? db.vatPayment.findMany({ where: { bankTransactionId: { not: null } } }) : Promise.resolve([]),
    vatRelevant ? filedPeriods() : Promise.resolve([]),
  ]);
  const vatByTx = new Map(vatRows.map((v) => [v.bankTransactionId!, v]));

  const transactions = rows.map((t) => {
    const amount = t.amount.toNumber();
    const base = {
      id: t.id,
      date: toDateInput(t.date),
      amount,
      currency: t.currency,
      counterpartyName: t.counterpartyName,
      counterpartyIban: t.counterpartyIban,
      purpose: t.purpose,
      status: t.status,
      matchedAt: t.matchedAt?.toISOString() ?? null,
      linked: t.document
        ? { type: "INVOICE" as const, id: t.document.id, number: t.document.number, name: t.document.buyerName ?? "", gross: t.document.grossTotal.toNumber(), status: t.document.status }
        : t.receipt
          ? { type: "RECEIPT" as const, id: t.receipt.id, number: t.receipt.receiptNumber, name: t.receipt.supplierName ?? "", gross: t.receipt.grossAmount?.toNumber() ?? 0, status: null }
          : null,
      /** Als Umsatzsteuer-Zahlung oder Erstattung gebucht (EÜR Zeile 58 bzw. 18) */
      vat: vatByTx.get(t.id) ? { kind: vatByTx.get(t.id)!.kind as "PAYMENT" | "REFUND", periodKey: vatByTx.get(t.id)!.periodKey } : null,
      /** Name oder Zweck deuten aufs Finanzamt; nur für Regelbesteuerte */
      vatCandidate: vatRelevant && t.status === "UNMATCHED" && looksLikeTaxOffice({ counterpartyName: t.counterpartyName, purpose: t.purpose }),
    };
    const suggestions =
      t.status === "UNMATCHED" ? suggestMatches({ amount, date: base.date, purpose: t.purpose, counterpartyName: t.counterpartyName, counterpartyIban: t.counterpartyIban }, targets, 4) : [];
    return { ...base, suggestions };
  });

  return {
    transactions,
    targets,
    /** Abgegebene Voranmeldungen zur Auswahl beim Buchen einer Überweisung ans Finanzamt */
    vatPeriods: filed.map((f) => ({ key: f.periodKey, label: f.label })),
    imports: imports.map((i) => ({ ...i, createdAt: i.createdAt.toISOString(), periodFrom: i.periodFrom?.toISOString() ?? null, periodTo: i.periodTo?.toISOString() ?? null })),
  };
}

export type ReconciliationData = Awaited<ReturnType<typeof getReconciliationData>>;
export type BankTransactionRow = ReconciliationData["transactions"][number];
