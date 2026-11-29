"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { validationFailed, type ActionResult } from "@/lib/action-result";
import { vatDueDate } from "@/lib/periods";
import { periodFromKey } from "@/lib/reports";
import { logVatPayment } from "./vat-payment-log";
import { getCompanySettings } from "@/features/settings/queries";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum fehlt");
const schema = z.object({
  kind: z.enum(["PAYMENT", "REFUND"]),
  amount: z.number().positive("Betrag fehlt").max(10_000_000),
  paidAt: day,
  periodKey: z.string().nullable(),
  dueDate: day.nullable(),
  assignedYear: z.number().int().min(2000).max(2100).nullable(),
  /** Nur ohne Zeitraum: Jahreserklärung, Sondervorauszahlung oder Sonstiges */
  purpose: z.enum(["ANNUAL", "SPECIAL", "OTHER"]).nullable().optional(),
  note: z.string().trim().max(200).nullable(),
});
export type VatPaymentInput = z.input<typeof schema>;

const at = (d: string) => new Date(`${d}T12:00:00`);
const SMALL = "Als Kleinunternehmer zahlst du keine Umsatzsteuer ans Finanzamt.";
/**
 * Zahlung ans Finanzamt oder Erstattung festhalten (EÜR Zeile 58 bzw. 18). Nur für Regelbesteuerte:
 * Kleinunternehmer führen keine Umsatzsteuer ab. Mit Zeitraum gehört sie zu einer Voranmeldung, ohne Zeitraum ist sie
 * eine Nachzahlung oder Erstattung aus der Jahreserklärung oder die Sondervorauszahlung.
 */
export async function recordVatPayment(input: VatPaymentInput): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const company = await getCompanySettings();
  if (company?.isSmallBusiness) return { ok: false, message: SMALL };
  const v = parsed.data;
  if (v.periodKey && !periodFromKey(v.periodKey)) return { ok: false, message: "Der Zeitraum ist ungültig." };
  if (v.purpose === "SPECIAL" && v.kind !== "PAYMENT") return { ok: false, message: "Die Sondervorauszahlung ist immer eine Zahlung." };
  await db.$transaction(async (tx) => {
    const data = {
      kind: v.kind,
      amount: v.amount,
      paidAt: at(v.paidAt),
      periodKey: v.periodKey,
      dueDate: v.dueDate ? at(v.dueDate) : null,
      assignedYear: v.assignedYear,
      purpose: v.periodKey ? null : (v.purpose ?? "OTHER"),
      note: v.note || null,
    };
    const row = await tx.vatPayment.create({ data });
    await logVatPayment(tx, row.id, "create", data, "Umsatzsteuer");
  });
  refresh();
  return { ok: true, message: v.kind === "PAYMENT" ? "Zahlung ans Finanzamt erfasst" : "Erstattung erfasst" };
}

/** Eintrag löschen; war er aus dem Bankabgleich gebucht, wird der Bankumsatz wieder offen. Das Protokoll bleibt. */
export async function deleteVatPayment(id: string): Promise<ActionResult> {
  await db.$transaction(async (tx) => {
    const v = await tx.vatPayment.findUnique({ where: { id } });
    if (!v) return;
    await tx.vatPayment.delete({ where: { id } });
    await logVatPayment(tx, id, "delete", v, "Umsatzsteuer");
    if (v.bankTransactionId) await tx.bankTransaction.update({ where: { id: v.bankTransactionId }, data: { status: "UNMATCHED", matchedAt: null } });
  });
  refresh();
  return { ok: true, message: "Eintrag gelöscht" };
}

/**
 * Bankumsatz als Zahlung (Abbuchung) bzw. Erstattung (Eingang) der Umsatzsteuer buchen. Die Fälligkeit kommt aus dem
 * Zeitraum, mit Dauerfristverlängerung einen Monat später; ohne Zeitraum gilt der Umsatz als Jahreserklärung.
 */
export async function bookVatPaymentFromBank(txId: string, periodKey: string | null): Promise<ActionResult> {
  const company = await getCompanySettings();
  if (company?.isSmallBusiness) return { ok: false, message: SMALL };
  const period = periodKey ? periodFromKey(periodKey) : null;
  if (periodKey && !period) return { ok: false, message: "Der Zeitraum ist ungültig." };
  try {
    const kind = await db.$transaction(async (tx) => {
      const bt = await tx.bankTransaction.findUnique({ where: { id: txId } });
      if (!bt) throw new Error("Bankumsatz nicht gefunden");
      if (bt.status !== "UNMATCHED") throw new Error("Umsatz ist bereits zugeordnet oder ignoriert");
      const amount = bt.amount.toNumber();
      if (amount === 0) throw new Error("Der Umsatz hat keinen Betrag");
      const k = amount < 0 ? "PAYMENT" : "REFUND";
      const data = {
        kind: k,
        amount: Math.abs(amount),
        paidAt: bt.date,
        periodKey: period?.key ?? null,
        dueDate: period ? at(vatDueDate(period, !!company?.vatDeadlineExtension)) : null,
        purpose: period ? null : "ANNUAL",
        assignedYear: null,
        note: `Bankabgleich${bt.counterpartyName ? ` · ${bt.counterpartyName}` : ""}`,
        bankTransactionId: bt.id,
      };
      const row = await tx.vatPayment.create({ data });
      await logVatPayment(tx, row.id, "create", data, "Bankabgleich");
      await tx.bankTransaction.update({ where: { id: txId }, data: { status: "MATCHED", matchedAt: new Date() } });
      return k;
    });
    refresh();
    return { ok: true, message: kind === "PAYMENT" ? "Als Umsatzsteuer-Zahlung gebucht" : "Als Umsatzsteuer-Erstattung gebucht" };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Buchen fehlgeschlagen" };
  }
}
