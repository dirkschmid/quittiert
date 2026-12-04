import { createHash } from "node:crypto";
import { parseCamt053 } from "./camt";
import { headerSignature, parseBankCsv, parseCsv, parseCsvWithMapping, type CsvMapping, type CsvSettings } from "./csv";
import { decodeText, type TextEncodingChoice } from "./normalize";
import type { ParsedTransaction, ParseResult } from "./types";

export type { ParsedTransaction, ParseResult } from "./types";
export type { CsvMapping, CsvSettings } from "./csv";

/** Gemerkte Zuordnung für ein CSV-Format (Bankprofil). */
export type BankCsvLayout = { settings: CsvSettings & { encoding: TextEncodingChoice }; mapping: CsvMapping };
export type BankProfileLike = BankCsvLayout & { name: string; signature: string };

/** Passt ein Profil zur Datei? Gleiche Kopfzeile an derselben Stelle, mit Trennzeichen und Zeichensatz des Profils. */
export function profileMatches(buf: Uint8Array, p: BankProfileLike): boolean {
  const rows = parseCsv(decodeText(buf, p.settings.encoding).replace(/^\uFEFF/, "").slice(0, 20_000), p.settings.delimiter);
  const header = rows[p.settings.headerRow];
  return !!header && headerSignature(header) === p.signature;
}

/** CSV nach einer festen Zuordnung lesen (Bankprofil oder Ansicht „Spalten zuordnen“). */
export function parseBankCsvWith(buf: Uint8Array, layout: BankCsvLayout, opts: { fileName?: string; format?: string } = {}): ParseResult {
  const text = decodeText(buf, layout.settings.encoding).replace(/^\uFEFF/, "");
  return parseCsvWithMapping(text, layout.settings, layout.mapping, opts);
}

/** Format automatisch erkennen (CAMT.053-XML oder Bank-CSV) und einlesen. */
export function parseBankFile(buf: Uint8Array, fileName = ""): ParseResult {
  const text = decodeText(buf).replace(/^\uFEFF/, "");
  const head = text.slice(0, 2000);
  if (/^\s*</.test(text) || /\.xml$/i.test(fileName)) {
    if (!/BkToCstmrStmt/.test(text)) {
      if (/BkToCstmrAcctRpt|BkToCstmrDbtCdtNtfctn/.test(head)) throw new Error("CAMT.052/.054 wird nicht unterstützt – bitte den Kontoauszug als CAMT.053 exportieren");
      throw new Error("Unbekanntes XML-Format – erwartet wird CAMT.053");
    }
    return parseCamt053(text);
  }
  return parseBankCsv(text, fileName);
}

/**
 * Fingerabdruck gegen Duplikate. Bevorzugt eine eindeutige Bankreferenz; sonst die fachlichen Felder
 * plus laufende Nummer identischer Umsätze innerhalb der Datei (zwei gleiche Kaffeebons am selben Tag
 * bleiben zwei Umsätze, ein erneuter Import derselben Datei erzeugt aber keine Duplikate).
 */
export function transactionHashes(list: ParsedTransaction[]): string[] {
  const seen = new Map<string, number>();
  return list.map((t) => {
    const base = [t.accountIban ?? "", t.date, t.amount.toFixed(2), t.counterpartyIban ?? "", (t.counterpartyName ?? "").toLowerCase(), t.purpose.toLowerCase().replace(/\s+/g, "")].join("|");
    const key = t.bankReference && !/^(notprovided|nonref)$/i.test(t.bankReference) ? `ref|${t.accountIban ?? ""}|${t.bankReference}|${t.amount.toFixed(2)}` : base;
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    return createHash("sha256").update(`${key}|#${n}`).digest("hex");
  });
}
