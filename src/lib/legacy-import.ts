import { parseDecimal } from "@/lib/calc";
import { UNIT_CODES } from "@/lib/units";
import type { DraftItem } from "@/features/documents/types";

/**
 * Altbelege: Rechnungen und Angebote, die vor der App von Hand erstellt und schon verschickt wurden.
 * Sie behalten ihre Nummer (eindeutig reicht, ein Format schreibt § 14 UStG nicht vor); das Original-PDF
 * wird archiviert. Rein und ohne Datenbank, die Server-Action steht in features/documents/legacy-import.ts.
 */

export const MAX_LEGACY_PDF_BYTES = 1_500_000;

/** Position aus dem Formular, Zahlen als Text wie im Editor */
export type LegacyItem = Pick<DraftItem, "title" | "description" | "quantity" | "quantityMax" | "unitCode" | "unitPrice" | "estimate" | "taxRate">;

export const LEGACY_TAX_RATES = ["19", "7"];

/** Fehler je Feld, Schlüssel wie „items.0.title“ (leer = gültig). Unverbindliche Positionen und Spannen gibt es nur bei Angeboten. */
export function validateLegacyItems(items: LegacyItem[], isQuote: boolean): Record<string, string> {
  const e: Record<string, string> = {};
  if (!items.length) e.items = "Mindestens eine Position angeben";
  items.forEach((it, i) => {
    const set = (field: keyof LegacyItem, message: string) => (e[`items.${i}.${field}`] = message);
    if (!it.title.trim()) set("title", "Bezeichnung fehlt");
    if (!(parseDecimal(it.quantity) > 0)) set("quantity", "Menge muss größer als 0 sein");
    if (!(it.unitCode in UNIT_CODES)) set("unitCode", "Einheit wählen");
    if (!(parseDecimal(it.unitPrice) > 0)) set("unitPrice", "Einzelpreis muss größer als 0 sein");
    if (!LEGACY_TAX_RATES.includes(it.taxRate)) set("taxRate", "Umsatzsteuer wählen");
    if (it.estimate && !isQuote) set("title", "Unverbindliche Positionen gibt es nur bei Angeboten");
    if (it.quantityMax.trim()) {
      if (!it.estimate) set("quantityMax", "Spannen gibt es nur bei unverbindlichen Positionen");
      else if (!(parseDecimal(it.quantityMax) > parseDecimal(it.quantity))) set("quantityMax", "Muss größer als die Menge sein");
    }
  });
  return e;
}

export type LegacyKind = "INVOICE" | "QUOTE";
export type LegacyStatus = "OPEN" | "PAID" | "ACCEPTED" | "REJECTED";

export type LegacyInput = {
  type: LegacyKind;
  number: string;
  issueDate: string;
  serviceDate: string;
  /** Fälligkeit (Rechnung) bzw. gültig bis (Angebot) */
  dueDate: string;
  status: LegacyStatus;
  paidAt: string;
  subject: string;
  customerId: string;
  items: LegacyItem[];
  bankOnOriginal: boolean;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => DATE.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export const NUMBER_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._\-/]{0,58}[\p{L}\p{N}]$/u;

/** Prüft die Eingaben, gibt Fehlermeldungen je Feld zurück (leer = gültig). */
export function validateLegacy(i: LegacyInput, today: string): Partial<Record<keyof LegacyInput | "pdf", string>> {
  const e: Partial<Record<keyof LegacyInput | "pdf", string>> = {};
  const isInvoice = i.type === "INVOICE";
  if (!i.number.trim()) e.number = "Nummer fehlt";
  else if (!NUMBER_PATTERN.test(i.number.trim())) e.number = "Erlaubt sind 2 bis 60 Zeichen: Buchstaben, Ziffern, Leerzeichen und . _ - /";
  if (!validDate(i.issueDate)) e.issueDate = i.issueDate ? "Datum ungültig" : "Datum fehlt";
  else if (i.issueDate > today) e.issueDate = "Ein Altbeleg kann nicht in der Zukunft liegen";
  if (i.serviceDate && !validDate(i.serviceDate)) e.serviceDate = "Datum ungültig";
  if (!validDate(i.dueDate)) e.dueDate = isInvoice ? "Fälligkeit fehlt" : "Gültig-bis-Datum fehlt";
  else if (validDate(i.issueDate) && i.dueDate < i.issueDate)
    e.dueDate = isInvoice ? "Fälligkeit liegt vor dem Rechnungsdatum" : "Gültig bis liegt vor dem Angebotsdatum";
  if (!i.customerId) e.customerId = "Kunde wählen";
  const allowed: LegacyStatus[] = isInvoice ? ["OPEN", "PAID"] : ["OPEN", "ACCEPTED", "REJECTED"];
  if (!allowed.includes(i.status)) e.status = "Status passt nicht zur Dokumentart";
  if (i.status === "PAID") {
    if (!validDate(i.paidAt)) e.paidAt = "Zahldatum fehlt";
    else if (validDate(i.issueDate) && i.paidAt < i.issueDate) e.paidAt = "Zahldatum liegt vor dem Rechnungsdatum";
    else if (i.paidAt > today) e.paidAt = "Zahldatum liegt in der Zukunft";
  }
  return e;
}

/** Nur echte PDFs: Magic Bytes, Größe. */
export function checkLegacyPdf(bytes: Uint8Array): string | null {
  if (!bytes.length) return "PDF fehlt";
  if (bytes.length > MAX_LEGACY_PDF_BYTES) return "PDF ist größer als 1,5 MB";
  const head = new TextDecoder().decode(bytes.subarray(0, 5));
  return head === "%PDF-" ? null : "Das ist keine PDF-Datei";
}
