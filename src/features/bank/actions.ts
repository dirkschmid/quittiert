"use server";

import { refresh } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { toDateInput } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import { suggestMatches } from "@/lib/payment-matching";
import { syncPaymentStatus } from "@/features/payments/sync";
import { loadOpenTargets } from "./queries";
import { STATEMENT_FILE_NAME } from "./constants";
import { getCompanySettings } from "@/features/settings/queries";
import { filedPeriodForDates, logChange } from "@/lib/server/change-log";
import { logVatPayment } from "@/features/reports/vat-payment-log";

type Target = { type: "INVOICE" | "RECEIPT"; id: string };

/**
 * Zuordnung bestätigen.
 *  Rechnung: Zahlung (Datum = Buchungstag, Referenz = Bankumsatz) → Status automatisch Teilbezahlt/Bezahlt
 *  Beleg:    Zahldatum setzen → „Bezahlt“
 * Alles in einer Transaktion; ein Bankumsatz kann nur einmal verbucht werden.
 */
async function applyMatch(txId: string, target: Target) {
  // Bei Ist-Versteuerung zählt ein Zahlungseingang in der Voranmeldung; der Bankabgleich fragt nicht nach
  // (auch Serienbestätigung), protokolliert aber und nennt den betroffenen gemeldeten Zeitraum.
  const company = await getCompanySettings();
  const ist = !!company && !company.isSmallBusiness && company.taxationMethod === "IST";
  return db.$transaction(async (tx) => {
    const bt = await tx.bankTransaction.findUnique({ where: { id: txId } });
    if (!bt) throw new Error("Bankumsatz nicht gefunden");
    if (bt.status !== "UNMATCHED") throw new Error("Umsatz ist bereits zugeordnet oder ignoriert");
    const amount = bt.amount.toNumber();

    if (target.type === "INVOICE") {
      if (amount <= 0) throw new Error("Ausgänge können keiner Rechnung zugeordnet werden");
      const doc = await tx.document.findUnique({ where: { id: target.id }, select: { type: true, status: true, number: true } });
      if (!doc || doc.type !== "INVOICE") throw new Error("Rechnung nicht gefunden");
      if (doc.status === "DRAFT" || doc.status === "CANCELLED") throw new Error(`Rechnung ${doc.number ?? ""} ist ${doc.status === "DRAFT" ? "ein Entwurf" : "storniert"}`);
      const created = await tx.payment.create({
        data: {
          documentId: target.id,
          amount,
          paymentDate: bt.date,
          method: "BANK_TRANSFER",
          note: `Bankabgleich${bt.counterpartyName ? ` · ${bt.counterpartyName}` : ""}`,
          bankTransactionId: bt.id,
        },
      });
      const filed = ist ? await filedPeriodForDates([bt.date], tx) : null;
      await logChange(tx, {
        entity: "payment",
        entityId: created.id,
        refId: target.id,
        action: "create",
        channel: "Bankabgleich",
        changes: [
          { field: "amount", label: "Betrag", from: null, to: amount.toFixed(2) },
          { field: "paymentDate", label: "Datum", from: null, to: toDateInput(bt.date) },
        ],
        filedPeriod: filed,
      });
      const state = await syncPaymentStatus(tx, target.id);
      await tx.bankTransaction.update({ where: { id: txId }, data: { status: "MATCHED", matchedAt: new Date(), documentId: target.id } });
      return { label: doc.number ?? "Rechnung", state: state.status === "PAID" ? "bezahlt" : `teilbezahlt (offen ${formatCurrency(state.open)})`, filed };
    }

    if (amount >= 0) throw new Error("Eingänge können keinem Ausgabenbeleg zugeordnet werden");
    const r = await tx.receipt.findUnique({ where: { id: target.id }, select: { paidAt: true, supplierName: true, status: true } });
    if (!r) throw new Error("Beleg nicht gefunden");
    if (r.paidAt) throw new Error("Beleg ist bereits als bezahlt markiert");
    await tx.receipt.update({ where: { id: target.id }, data: { paidAt: bt.date } });
    if (r.status === "BOOKED")
      await logChange(tx, { entity: "receipt", entityId: target.id, refId: target.id, action: "update", channel: "Bankabgleich", changes: [{ field: "paidAt", label: "Bezahlt am", from: null, to: toDateInput(bt.date) }] });
    await tx.bankTransaction.update({ where: { id: txId }, data: { status: "MATCHED", matchedAt: new Date(), receiptId: target.id } });
    return { label: r.supplierName ?? "Beleg", state: "bezahlt", filed: null as string | null };
  });
}

export async function confirmMatch(txId: string, target: Target): Promise<ActionResult> {
  try {
    const r = await applyMatch(txId, target);
    refresh();
    return { ok: true, message: `${r.label} als ${r.state} verbucht${r.filed ? `. ${r.filed} ist schon gemeldet: korrigierte Voranmeldung prüfen.` : ""}` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Zuordnung fehlgeschlagen" };
  }
}

/** Alle eindeutigen 100-%-Treffer bestätigen. Ziele werden nur einmal verbraucht (keine Doppelbuchung). */
export async function confirmAllExact(): Promise<ActionResult<{ confirmed: number; skipped: number }>> {
  const [pending, targets] = await Promise.all([db.bankTransaction.findMany({ where: { status: "UNMATCHED" }, orderBy: { date: "asc" } }), loadOpenTargets()]);
  const used = new Set<string>();
  let confirmed = 0;
  let skipped = 0;
  for (const bt of pending) {
    const [top] = suggestMatches({ amount: bt.amount.toNumber(), date: toDateInput(bt.date), purpose: bt.purpose, counterpartyName: bt.counterpartyName, counterpartyIban: bt.counterpartyIban }, targets.filter((t) => !used.has(t.id)), 2);
    if (!top || top.confidence < 100 || top.ambiguous) continue;
    try {
      await applyMatch(bt.id, { type: top.target.type, id: top.target.id });
      used.add(top.target.id);
      confirmed++;
    } catch {
      skipped++;
    }
  }
  refresh();
  return { ok: true, message: confirmed ? `${confirmed} Treffer bestätigt${skipped ? ` · ${skipped} übersprungen` : ""}` : "Keine eindeutigen 100-%-Treffer", data: { confirmed, skipped } };
}

/** Zuordnung aufheben: Zahlung entfernen bzw. Beleg wieder offen; Status wird neu berechnet. */
export async function unmatch(txId: string): Promise<ActionResult> {
  await db.$transaction(async (tx) => {
    const bt = await tx.bankTransaction.findUniqueOrThrow({ where: { id: txId } });
    if (bt.documentId) {
      const payments = await tx.payment.findMany({ where: { bankTransactionId: bt.id } });
      await tx.payment.deleteMany({ where: { bankTransactionId: bt.id } });
      for (const p of payments)
        await logChange(tx, {
          entity: "payment",
          entityId: p.id,
          refId: bt.documentId,
          action: "delete",
          channel: "Bankabgleich",
          changes: [
            { field: "amount", label: "Betrag", from: p.amount.toNumber().toFixed(2), to: null },
            { field: "paymentDate", label: "Datum", from: toDateInput(p.paymentDate), to: null },
          ],
        });
      await syncPaymentStatus(tx, bt.documentId);
    }
    if (bt.receiptId) {
      const r = await tx.receipt.findUniqueOrThrow({ where: { id: bt.receiptId }, select: { paidAt: true, status: true } });
      await tx.receipt.update({ where: { id: bt.receiptId }, data: { paidAt: null } });
      if (r.status === "BOOKED")
        await logChange(tx, { entity: "receipt", entityId: bt.receiptId, refId: bt.receiptId, action: "update", channel: "Bankabgleich", changes: [{ field: "paidAt", label: "Bezahlt am", from: r.paidAt ? toDateInput(r.paidAt) : null, to: null }] });
    }
    // Aus dem Bankabgleich als Umsatzsteuer-Zahlung oder Erstattung gebucht: Eintrag mit entfernen
    const vat = await tx.vatPayment.findUnique({ where: { bankTransactionId: bt.id } });
    if (vat) {
      await tx.vatPayment.delete({ where: { id: vat.id } });
      await logVatPayment(tx, vat.id, "delete", vat, "Bankabgleich");
    }
    await tx.bankTransaction.update({ where: { id: txId }, data: { status: "UNMATCHED", matchedAt: null, documentId: null, receiptId: null } });
  });
  refresh();
  return { ok: true, message: "Zuordnung aufgehoben" };
}

export async function setIgnored(txId: string, ignored: boolean): Promise<ActionResult> {
  const bt = await db.bankTransaction.findUnique({ where: { id: txId }, select: { status: true } });
  if (!bt) return { ok: false, message: "Bankumsatz nicht gefunden" };
  if (bt.status === "MATCHED") return { ok: false, message: "Zugeordnete Umsätze zuerst lösen" };
  await db.bankTransaction.update({ where: { id: txId }, data: { status: ignored ? "IGNORED" : "UNMATCHED" } });
  refresh();
  return { ok: true, message: ignored ? "Umsatz ignoriert" : "Umsatz wiederhergestellt" };
}

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

async function openOutgoing(tx: Prisma.TransactionClient, txId: string) {
  const bt = await tx.bankTransaction.findUnique({ where: { id: txId } });
  if (!bt) throw new Error("Bankumsatz nicht gefunden");
  if (bt.status !== "UNMATCHED") throw new Error("Umsatz ist bereits zugeordnet oder ignoriert");
  if (bt.amount.toNumber() >= 0) throw new Error("Belege gehören zu Abbuchungen, nicht zu Eingängen");
  return bt;
}

/**
 * Beleg aus dem Bankabgleich: Der hochgeladene (und analysierte) Beleg bekommt „bezahlt am“ aus dem Umsatz, dazu
 * Betrag, Lieferant und Belegdatum, wo der Beleg selbst nichts hergibt. Danach ist der Umsatz zugeordnet;
 * der Beleg wartet unter „Zu prüfen“ aufs Verbuchen.
 */
export async function attachReceiptToTransaction(txId: string, receiptId: string): Promise<ActionResult> {
  try {
    const label = await db.$transaction(async (tx) => {
      const bt = await openOutgoing(tx, txId);
      const r = await tx.receipt.findUnique({ where: { id: receiptId } });
      if (!r) throw new Error("Beleg nicht gefunden");
      if (r.paidAt) throw new Error("Dieser Beleg ist schon als bezahlt erfasst. Ordne ihn über „Zuordnen“ zu oder lade einen anderen hoch.");
      const amount = r2(Math.abs(bt.amount.toNumber()));
      // Netto/Steuer nur, wenn der Beleg keinen Betrag hergab; Steuersatz wie erkannt, sonst 19 %
      const rate = r.taxRate?.toNumber() ?? 19;
      const fill = r.grossAmount == null ? { grossAmount: amount, netAmount: r2(amount / (1 + rate / 100)), taxAmount: r2(amount - amount / (1 + rate / 100)), taxRate: rate } : {};
      await tx.receipt.update({
        where: { id: receiptId },
        data: { paidAt: bt.date, ...fill, ...(r.supplierName ? {} : { supplierName: bt.counterpartyName ?? null }), ...(r.receiptDate ? {} : { receiptDate: bt.date }) },
      });
      if (r.status === "BOOKED")
        await logChange(tx, { entity: "receipt", entityId: receiptId, refId: receiptId, action: "update", channel: "Bankabgleich", changes: [{ field: "paidAt", label: "Bezahlt am", from: null, to: toDateInput(bt.date) }] });
      await tx.bankTransaction.update({ where: { id: txId }, data: { status: "MATCHED", matchedAt: new Date(), receiptId } });
      return r.supplierName ?? bt.counterpartyName ?? "Beleg";
    });
    refresh();
    return { ok: true, message: `${label}: Beleg angelegt und zugeordnet` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Zuordnung fehlgeschlagen" };
  }
}

/**
 * „Kontoauszug genügt“: für Abbuchungen ohne eigenen Beleg (Kontoführung, Zahlungsgebühren). Legt einen Beleg ohne
 * Datei an (Bankgebühren, ohne Vorsteuer, bezahlt am Buchungstag) und ordnet ihn zu. Verbucht wird wie üblich.
 */
export async function createStatementReceipt(txId: string): Promise<ActionResult<{ receiptId: string }>> {
  try {
    const r = await db.$transaction(async (tx) => {
      const bt = await openOutgoing(tx, txId);
      const amount = r2(Math.abs(bt.amount.toNumber()));
      const receipt = await tx.receipt.create({
        data: {
          status: "INBOX",
          supplierName: bt.counterpartyName ?? "Bank",
          receiptDate: bt.date,
          description: `Nachweis: Kontoauszug vom ${toDateInput(bt.date).split("-").reverse().join(".")}${bt.purpose ? ` · ${bt.purpose.slice(0, 200)}` : ""}`,
          grossAmount: amount,
          netAmount: amount,
          taxAmount: 0,
          taxRate: 0,
          skr03Account: "4970",
          paidAt: bt.date,
          fileName: STATEMENT_FILE_NAME,
          filePath: "",
          mimeType: "text/plain",
          fileSize: 0,
          fileSha256: `kontoauszug-${bt.id}`,
        },
      });
      await tx.bankTransaction.update({ where: { id: txId }, data: { status: "MATCHED", matchedAt: new Date(), receiptId: receipt.id } });
      return receipt.id;
    });
    refresh();
    return { ok: true, message: "Beleg ohne Datei angelegt und zugeordnet (Nachweis: Kontoauszug)", data: { receiptId: r } };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Anlegen fehlgeschlagen" };
  }
}
