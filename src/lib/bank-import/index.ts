import { createHash } from "node:crypto";
import { parseCamt053 } from "./camt";
import { parseBankCsv } from "./csv";
import { decodeText } from "./normalize";
import type { ParsedTransaction, ParseResult } from "./types";

export type { ParsedTransaction, ParseResult } from "./types";

/** Format automatisch erkennen (CAMT.053-XML oder Bank-CSV) und einlesen. */
export function parseBankFile(buf: Uint8Array, fileName = ""): ParseResult {
  const text = decodeText(buf).replace(/^﻿/, "");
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
