"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { parseDecimal } from "@/lib/calc";
import { fromDateInput, toDateInput, todayInput } from "@/lib/dates";
import { diffFields, filedPeriodForDates, logChange } from "@/lib/server/change-log";
import { deleteReceiptFile } from "@/lib/server/receipt-storage";
import { bookingMessage, bookingProblems, receiptDraftSchema } from "./schema";
import type { ReceiptDraft } from "./types";

const nn = (v: string) => (v.trim() ? v.trim() : null);

/** Eigenbelege für Fahrten sind festgeschrieben: Betrag, Datum und Zahlung folgen der Fahrt (zusätzlich per Trigger abgesichert). */
const isMileageReceipt = async (id: string) => !!(await db.mileageTrip.findUnique({ where: { receiptId: id }, select: { id: true } }));
const MILEAGE_LOCKED = "Das ist ein Eigenbeleg für eine Fahrt. Er ist festgeschrieben und lässt sich hier nicht ändern.";

/**
 * Speichert die Angaben eines Belegs.
 * - `book`: verbucht ihn (Pflichtangaben inkl. Kategorie, bei Bewirtung Anlass und Gäste). Aus „Zu prüfen“ und
 *   „Klärungsbedarf“ wird „Verbucht“; die Klärungsnotiz entfällt dann.
 * - `clarify`: markiert ihn als Klärungsbedarf mit kurzer Notiz. Keine Kategorie nötig; verbuchte Belege bleiben verbucht.
 */
/** Felder fürs Änderungsprotokoll; die mit `vat` verändern die Voranmeldung (Vorsteuer nach Belegdatum). */
const RECEIPT_FIELDS: [keyof ReceiptSnapshot & string, string][] = [
  ["supplierName", "Lieferant"],
  ["receiptDate", "Belegdatum"],
  ["receiptNumber", "Belegnummer"],
  ["grossAmount", "Brutto"],
  ["netAmount", "Netto"],
  ["taxAmount", "Vorsteuer"],
  ["taxRate", "Steuersatz"],
  ["taxLines", "Steuersätze"],
  ["reverseCharge", "Reverse Charge"],
  ["skr03Account", "Kategorie"],
  ["paidAt", "Bezahlt am"],
  ["description", "Notiz"],
  ["entertainmentOccasion", "Anlass"],
  ["entertainmentGuests", "Gäste"],
  ["status", "Status"],
];
const VAT_FIELDS = new Set(["receiptDate", "grossAmount", "netAmount", "taxAmount", "taxRate", "taxLines", "reverseCharge", "status"]);
type ReceiptSnapshot = {
  supplierName: string | null; receiptDate: Date | null; receiptNumber: string | null; grossAmount: unknown; netAmount: unknown; taxAmount: unknown;
  taxRate: unknown; taxLines: string | null; reverseCharge: string | null; skr03Account: string | null; paidAt: Date | null; description: string | null;
  entertainmentOccasion: string | null; entertainmentGuests: string | null; status: string;
};
/** „Nein“ und „nicht angegeben“ verändern die Voranmeldung nicht */
const isReverse = (v: string | null) => v === "EU" || v === "NON_EU";
const num = (v: unknown) => (v == null ? null : Number(String(v)).toFixed(2));
const FORMAT: Record<string, (v: unknown) => string | null> = { grossAmount: num, netAmount: num, taxAmount: num, reverseCharge: (v) => (v === "EU" ? "Anbieter in der EU" : v === "NON_EU" ? "Anbieter außerhalb der EU" : v === "NONE" ? "Nein" : null), taxRate: (v) => (v == null ? null : String(Number(String(v)))) };

export async function saveReceipt(id: string, input: ReceiptDraft, opts: { book: boolean; clarify?: string; confirmed?: boolean }): Promise<ActionResult> {
  if (await isMileageReceipt(id)) return { ok: false, message: MILEAGE_LOCKED };
  const parsed = receiptDraftSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const d = parsed.data;
  if (opts.book) {
    const problems = bookingProblems(d);
    if (Object.keys(problems).length) return { ok: false, message: bookingMessage(problems), fieldErrors: problems };
  }
  const note = opts.clarify?.trim() ?? "";
  if (opts.clarify !== undefined && (note.length < 3 || note.length > 300))
    return { ok: false, message: "Schreib kurz dazu, was zu klären ist (3 bis 300 Zeichen).", fieldErrors: { clarifyNote: ["Was ist zu klären? z. B. Privatanteil prüfen"] } };
  const existing = await db.receipt.findUnique({ where: { id } });
  if (!existing) return { ok: false, message: "Beleg nicht gefunden" };
  const open = existing.status === "INBOX" || existing.status === "CLARIFY";
  if (opts.clarify !== undefined && !open) return { ok: false, message: "Verbuchte Belege bleiben verbucht. Notier Offenes in der Notiz." };

  const mixed = d.taxRate === "mixed" && d.taxLines.length > 1;
  const entertainment = d.skr03Account === "4650";
  const data = {
      supplierName: nn(d.supplierName),
      receiptDate: fromDateInput(d.receiptDate),
      receiptNumber: nn(d.receiptNumber),
      description: nn(d.description),
      grossAmount: d.grossAmount ? parseDecimal(d.grossAmount) : null,
      netAmount: d.netAmount ? parseDecimal(d.netAmount) : null,
      taxAmount: d.taxAmount ? parseDecimal(d.taxAmount) : null,
      taxRate: mixed ? Math.max(...d.taxLines.map((l) => l.rate)) : d.taxRate === "mixed" ? 19 : Number(d.taxRate),
      taxLines: mixed ? JSON.stringify(d.taxLines.map((l) => ({ rate: l.rate, net: parseDecimal(l.net), tax: parseDecimal(l.tax) }))) : null,
      // Nur ohne ausgewiesene Umsatzsteuer möglich, sonst zählte die Steuer doppelt
      reverseCharge: d.taxRate === "0" && parseDecimal(d.taxAmount) === 0 ? d.reverseCharge || null : null,
      skr03Account: nn(d.skr03Account),
      // Bewirtungsangaben nur bei Bewirtung speichern, sonst leeren (sie gehören zu diesem Konto)
      entertainmentOccasion: entertainment ? nn(d.entertainmentOccasion) : null,
      entertainmentGuests: entertainment ? nn(d.entertainmentGuests) : null,
      paidAt: d.paid ? fromDateInput(d.paidAt || d.receiptDate || todayInput()) : null,
      ...(opts.book && open ? { status: "BOOKED" as const, bookedAt: new Date(), clarifyNote: null } : {}),
      ...(opts.clarify !== undefined ? { status: "CLARIFY" as const, clarifyNote: note } : {}),
  } as const;

  // Änderungsprotokoll für alles, was verbucht ist oder jetzt verbucht wird
  const booking = opts.book && open;
  const logged = existing.status === "BOOKED" || booking;
  const format = (field: string) => (v: unknown) => (FORMAT[field] ? FORMAT[field](v) : v == null || v === "" ? null : v instanceof Date ? toDateInput(v) : String(v));
  const changes = logged
    ? diffFields(existing as unknown as Record<string, never>, data as unknown as Record<string, never>, RECEIPT_FIELDS.map(([f, l]) => [f, l, format(f)] as [string, string, (v: unknown) => string | null]))
    : [];
  // Gemeldeter Zeitraum: Rückfrage, wenn sich etwas ändert, das die Voranmeldung verschiebt (alter oder neuer Belegdatum)
  const vatRelevant = booking || changes.some((c) => VAT_FIELDS.has(c.field) && !(c.field === "reverseCharge" && !isReverse(existing.reverseCharge) && !isReverse(data.reverseCharge)));
  const filed = logged && vatRelevant ? await filedPeriodForDates([existing.receiptDate, data.receiptDate]) : null;
  if (filed && !opts.confirmed)
    return {
      ok: false,
      message: `${filed} ist schon gemeldet.`,
      confirm: { title: `${filed} ist schon gemeldet`, text: "Die Änderung verschiebt die Werte der abgegebenen Voranmeldung. Danach ist eine korrigierte Voranmeldung nötig. Die Änderung wird protokolliert.", action: "Trotzdem speichern" },
    };

  await db.$transaction(async (tx) => {
    await tx.receipt.update({ where: { id }, data });
    if (logged) await logChange(tx, { entity: "receipt", entityId: id, refId: id, action: booking ? "book" : "update", channel: "Beleg-Formular", changes, filedPeriod: filed });
  });
  refresh();
  return { ok: true, message: opts.book ? "Beleg verbucht" : opts.clarify !== undefined ? "Als Klärungsbedarf markiert" : "Beleg gespeichert" };
}

export async function setReceiptPaid(id: string, paid: boolean, date?: string): Promise<ActionResult> {
  // Der Zahlungstag entscheidet, in welches Jahr der EÜR die Ausgabe fällt: nie stillschweigend annehmen
  const paidOn = paid ? fromDateInput(date) : null;
  if (paid && (!paidOn || Number.isNaN(paidOn.getTime()) || toDateInput(paidOn) !== date)) return { ok: false, message: "Zahlungsdatum fehlt" };
  const r = await db.receipt.findUnique({ where: { id }, select: { paidAt: true, status: true } });
  if (!r) return { ok: false, message: "Beleg nicht gefunden" };
  if (await isMileageReceipt(id)) return { ok: false, message: MILEAGE_LOCKED };
  const paidAt = paidOn;
  // Zahldatum betrifft die EÜR, nicht die Voranmeldung (Vorsteuer nach Belegdatum): protokollieren, nicht nachfragen
  await db.$transaction(async (tx) => {
    await tx.receipt.update({ where: { id }, data: { paidAt } });
    if (r.status === "BOOKED")
      await logChange(tx, { entity: "receipt", entityId: id, refId: id, action: "update", channel: "Belegliste", changes: [{ field: "paidAt", label: "Bezahlt am", from: r.paidAt ? toDateInput(r.paidAt) : null, to: paidAt ? toDateInput(paidAt) : null }] });
  });
  refresh();
  return { ok: true, message: paid ? "Zahlung erfasst" : "Zahlung zurückgenommen" };
}

/** Nur unverbuchte Belege (zu prüfen, Klärungsbedarf) dürfen gelöscht werden; verbuchte Belege sind aufbewahrungspflichtig (§ 147 AO). */
export async function deleteReceipt(id: string): Promise<ActionResult> {
  const r = await db.receipt.findUnique({ where: { id }, select: { status: true, filePath: true, asset: { select: { name: true } } } });
  if (!r) return { ok: false, message: "Beleg nicht gefunden" };
  if (r.asset) return { ok: false, message: `Der Beleg gehört zur Anlage „${r.asset.name}“. Entferne zuerst die Anlage unter Anlagen.` };
  if (r.status !== "INBOX" && r.status !== "CLARIFY") return { ok: false, message: "Verbuchte Belege können nicht gelöscht werden (Aufbewahrungspflicht)." };
  // Zugeordnete Bankumsätze wieder freigeben, sonst verhindert die Verknüpfung das Löschen
  const released = await db.$transaction(async (tx) => {
    const n = await tx.bankTransaction.updateMany({ where: { receiptId: id }, data: { status: "UNMATCHED", matchedAt: null, receiptId: null } });
    await tx.receipt.delete({ where: { id } });
    return n.count;
  });
  await deleteReceiptFile(r.filePath);
  refresh();
  return { ok: true, message: released ? "Beleg gelöscht, der Bankumsatz ist wieder offen" : "Beleg gelöscht" };
}
