import { parseDecimal } from "@/lib/calc";
import type { DraftItem } from "@/features/documents/types";

/**
 * Altbelege: Rechnungen und Angebote, die vor der App von Hand erstellt und schon verschickt wurden.
 * Sie behalten ihre Nummer (eindeutig reicht, ein Format schreibt § 14 UStG nicht vor); das Original-PDF
 * wird archiviert. Rein und ohne Datenbank, die Server-Action steht in features/documents/legacy-import.ts.
 */

export const MAX_LEGACY_PDF_BYTES = 1_500_000;

export const LEGACY_UNITS: Record<string, string> = {
  h: "HUR",
  std: "HUR",
  "std.": "HUR",
  stunde: "HUR",
  stunden: "HUR",
  tag: "DAY",
  tage: "DAY",
  tagessatz: "DAY",
  stk: "C62",
  "stk.": "C62",
  stück: "C62",
  stueck: "C62",
  pauschal: "C62",
  pauschale: "C62",
};

export type LegacyItem = Omit<DraftItem, "key" | "taxRate" | "taxCategory">;

export type LegacyItemsResult = { items: LegacyItem[]; errors: string[] };

/**
 * Positionen aus Textzeilen: `Titel | Menge | Einheit | Einzelpreis | Beschreibung (optional)`.
 * Ein `~` vor dem Titel macht die Position bei Angeboten unverbindlich (Optionen, Richtwerte: zählt nicht zur Summe).
 * Mengenspannen wie „5-7“ sind erlaubt (nur mit `~`). Leere Zeilen werden übersprungen.
 */
export function parseLegacyItems(text: string, isQuote: boolean): LegacyItemsResult {
  const items: LegacyItem[] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const n = i + 1;
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length < 4) return void errors.push(`Zeile ${n}: Format ist Titel | Menge | Einheit | Einzelpreis`);
    let title = parts[0];
    const estimate = title.startsWith("~");
    if (estimate) title = title.slice(1).trim();
    if (estimate && !isQuote) return void errors.push(`Zeile ${n}: Unverbindliche Positionen (~) gibt es nur bei Angeboten`);
    if (!title) return void errors.push(`Zeile ${n}: Titel fehlt`);

    const range = /^(\d+(?:[.,]\d+)?)\s*(?:-|–|bis)\s*(\d+(?:[.,]\d+)?)$/.exec(parts[1]);
    const qty = range ? parseDecimal(range[1]) : parseDecimal(parts[1]);
    const qtyMax = range ? parseDecimal(range[2]) : 0;
    if (!(qty > 0)) return void errors.push(`Zeile ${n}: Menge muss größer als 0 sein`);
    if (range && !estimate) return void errors.push(`Zeile ${n}: Mengenspannen nur bei unverbindlichen Positionen (~)`);
    if (range && !(qtyMax > qty)) return void errors.push(`Zeile ${n}: Obergrenze der Spanne muss größer sein`);

    const unitKey = parts[2].toLowerCase();
    const unitCode = LEGACY_UNITS[unitKey] ?? (/^[A-Z0-9]{2,3}$/.test(parts[2]) ? parts[2] : null);
    if (!unitCode) return void errors.push(`Zeile ${n}: Einheit „${parts[2]}“ unbekannt (h, Tag, Stk, pauschal)`);

    const price = parseDecimal(parts[3]);
    if (!(price > 0)) return void errors.push(`Zeile ${n}: Einzelpreis muss größer als 0 sein`);

    items.push({
      articleNumber: "",
      title,
      description: parts.slice(4).join(" | ").trim(),
      quantity: String(qty),
      unitCode,
      unitPrice: String(price),
      discountPercent: "",
      section: "",
      estimate,
      quantityMax: range ? String(qtyMax) : "",
    });
  });
  if (!items.length && !errors.length) errors.push("Mindestens eine Position angeben");
  return { items, errors };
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
  itemsText: string;
  bankOnOriginal: boolean;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => DATE.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export const NUMBER_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._\-/]{0,58}[\p{L}\p{N}]$/u;

/** Prüft die Eingaben, gibt Fehlermeldungen je Feld zurück (leer = gültig). */
export function validateLegacy(i: LegacyInput, today: string): Partial<Record<keyof LegacyInput | "pdf", string>> {
  const e: Partial<Record<keyof LegacyInput | "pdf", string>> = {};
  const isInvoice = i.type === "INVOICE";
  if (!NUMBER_PATTERN.test(i.number.trim()))
    e.number = "Nummer fehlt oder enthält ungültige Zeichen (Buchstaben, Ziffern, Leerzeichen und . _ - / erlaubt)";
  if (!validDate(i.issueDate)) e.issueDate = "Datum ungültig";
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
