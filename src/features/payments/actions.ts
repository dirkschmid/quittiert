"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { parseDecimal } from "@/lib/calc";
import { fromDateInput, toDateInput } from "@/lib/dates";
import { filedPeriodForDates, logChange } from "@/lib/server/change-log";
import { formatCurrency } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/payments";
import { getCompanySettings } from "@/features/settings/queries";
import { DEFAULT_RESERVE_PERCENT, invoiceReserve } from "@/lib/tax-reserve";
import { syncPaymentStatus } from "./sync";

const paymentSchema = z.object({
  amount: z
    .string()
    .transform(parseDecimal)
    .refine((v) => v > 0, "Betrag muss größer als 0 sein")
    .refine((v) => v < 1e8, "Unplausibler Betrag"),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum erforderlich"),
  method: z.enum(PAYMENT_METHODS.map((m) => m.value) as [string, ...string[]]),
  note: z.string().trim().max(300).transform((v) => v || null),
  /** gesetzt, wenn die Zahlung aus dem Bankabgleich kommt */
  bankTransactionId: z.string().max(200).nullish(),
});

export type PaymentInput = z.input<typeof paymentSchema>;

/** Voll- oder Teilzahlung verbuchen; Status springt automatisch auf Teilbezahlt bzw. Bezahlt. */
/** Bei Ist-Versteuerung zählt der Zahlungseingang in der Voranmeldung: Liegt er in einem gemeldeten Zeitraum, erst nachfragen. */
async function filedForPayment(date: Date | string): Promise<string | null> {
  const company = await getCompanySettings();
  if (!company || company.isSmallBusiness || company.taxationMethod !== "IST") return null;
  return filedPeriodForDates([date]);
}
const filedConfirm = (label: string, action: string) => ({
  ok: false as const,
  message: `${label} ist schon gemeldet.`,
  confirm: { title: `${label} ist schon gemeldet`, text: "Die Zahlung zählt bei Ist-Versteuerung in diesem Zeitraum und verschiebt die abgegebene Voranmeldung. Danach ist eine korrigierte Voranmeldung nötig. Die Änderung wird protokolliert.", action },
});

export async function recordPayment(documentId: string, input: PaymentInput, opts: { confirmed?: boolean } = {}): Promise<ActionResult<{ status: string; open: number }>> {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const p = parsed.data;

  const doc = await db.document.findUnique({ where: { id: documentId }, select: { type: true, status: true, number: true, netTotal: true, grossTotal: true } });
  if (!doc || doc.type !== "INVOICE") return { ok: false, message: "Rechnung nicht gefunden" };
  if (doc.status === "DRAFT") return { ok: false, message: "Zahlungen erst nach dem Festschreiben erfassen" };
  if (doc.status === "CANCELLED") return { ok: false, message: "Rechnung ist storniert" };

  if (p.bankTransactionId) {
    const used = await db.payment.findUnique({ where: { bankTransactionId: p.bankTransactionId }, select: { document: { select: { number: true } } } });
    if (used) return { ok: false, message: `Dieser Bankumsatz ist bereits auf ${used.document.number} verbucht` };
  }

  const filed = await filedForPayment(p.paymentDate);
  if (filed && !opts.confirmed) return filedConfirm(filed, "Trotzdem erfassen");

  const state = await db.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        documentId,
        amount: p.amount,
        paymentDate: fromDateInput(p.paymentDate)!,
        method: p.method as never,
        note: p.note,
        bankTransactionId: p.bankTransactionId ?? null,
      },
    });
    await logChange(tx, {
      entity: "payment",
      entityId: created.id,
      refId: documentId,
      action: "create",
      channel: "Zahlung erfassen",
      changes: [
        { field: "amount", label: "Betrag", from: null, to: p.amount.toFixed(2) },
        { field: "paymentDate", label: "Datum", from: null, to: p.paymentDate },
      ],
      filedPeriod: filed,
    });
    return syncPaymentStatus(tx, documentId);
  });
  refresh();
  const base =
    state.status === "PAID"
      ? state.overpaid > 0
        ? `Bezahlt – Überzahlung ${formatCurrency(state.overpaid)}`
        : "Rechnung vollständig bezahlt"
      : `Teilzahlung erfasst – offen ${formatCurrency(state.open)}`;
  // Steuer-Rücklage für genau diese Zahlung (Überzahlung zählt nicht)
  const percent = (await getCompanySettings())?.taxReservePercent ?? DEFAULT_RESERVE_PERCENT;
  const effective = Math.max(0, p.amount - state.overpaid);
  const reserve = percent > 0 ? invoiceReserve(doc.netTotal.toNumber(), doc.grossTotal.toNumber(), effective, percent).due : 0;
  const message = reserve > 0 ? `${base}. Lege jetzt ${formatCurrency(reserve)} für die Steuer beiseite.` : base;
  return { ok: true, message, data: { status: state.status, open: state.open } };
}

/** Zahlung entfernen (Korrektur einer Fehlbuchung); Status wird neu berechnet. */
export async function deletePayment(paymentId: string, opts: { confirmed?: boolean } = {}): Promise<ActionResult> {
  const payment = await db.payment.findUnique({ where: { id: paymentId }, select: { documentId: true, amount: true, paymentDate: true } });
  if (!payment) return { ok: false, message: "Zahlung nicht gefunden" };
  const filed = await filedForPayment(payment.paymentDate);
  if (filed && !opts.confirmed) return filedConfirm(filed, "Trotzdem entfernen");
  await db.$transaction(async (tx) => {
    await tx.payment.delete({ where: { id: paymentId } });
    await logChange(tx, {
      entity: "payment",
      entityId: paymentId,
      refId: payment.documentId,
      action: "delete",
      channel: "Zahlung entfernen",
      changes: [
        { field: "amount", label: "Betrag", from: payment.amount.toNumber().toFixed(2), to: null },
        { field: "paymentDate", label: "Datum", from: toDateInput(payment.paymentDate), to: null },
      ],
      filedPeriod: filed,
    });
    await syncPaymentStatus(tx, payment.documentId);
  });
  refresh();
  return { ok: true, message: "Zahlung entfernt" };
}
