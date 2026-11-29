import type { ParsedTransaction, ParseResult } from "./types";
import { cleanText, normalizeIban, parseBankAmount, parseBankDate } from "./normalize";

/** RFC-4180-CSV mit wählbarem Trennzeichen, Anführungszeichen und Zeilenumbrüchen in Feldern. */
export function parseCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f.trim())) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim())) rows.push(row);
  return rows;
}

const norm = (h: string) =>
  h.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/["']/g, "").replace(/\s+/g, " ").trim();

/** Spaltennamen (normalisiert) je Zielfeld – deckt Sparkasse, Volksbank/VR, N26, Kontist, Qonto, DKB, ING u. a. ab. */
const ALIASES: Record<string, string[]> = {
  date: ["buchungstag", "buchungsdatum", "booking date", "booking_date", "date", "datum", "settlement date (utc)", "settlement date", "operation date (utc)", "transaction date", "completed date", "buchung"],
  valueDate: ["valutadatum", "valuta", "wertstellung", "value date", "value_date"],
  amount: ["betrag", "betrag (eur)", "amount (eur)", "amount", "total amount (incl. vat)", "umsatz", "umsatz in eur", "betrag in eur", "amount eur", "payment amount"],
  debit: ["soll", "debit", "ausgang", "belastung"],
  credit: ["haben", "credit", "eingang", "gutschrift"],
  sign: ["soll/haben", "s/h", "soll / haben"],
  name: [
    "beguenstigter/zahlungspflichtiger", "name zahlungsbeteiligter", "partner name", "payee", "counterparty name", "counterparty",
    "empfaenger/absender", "sender_receiver", "auftraggeber/empfaenger", "auftraggeber / beguenstigter", "zahlungsempfaenger*in", "zahlungspflichtige*r", "empfaenger", "name",
  ],
  iban: ["kontonummer/iban", "iban zahlungsbeteiligter", "partner iban", "account number", "counterparty iban", "iban", "iban / kontonummer", "kontonummer"],
  purpose: ["verwendungszweck", "payment reference", "reference", "description", "purpose", "beschreibung", "booking text"],
  type: ["buchungstext", "transaction type", "type", "umsatzart"],
  currency: ["waehrung", "currency", "wahrung", "payment currency"],
  reference: ["kundenreferenz (end-to-end)", "end-to-end-referenz", "end-to-end-id", "transaction id", "transaktions-id", "id"],
  account: ["auftragskonto", "iban auftragskonto", "account iban", "kontonummer auftragskonto"],
  status: ["status", "info"],
};

function detectBank(headers: string[]): string {
  const h = headers.join("|");
  if (h.includes("completed date") && h.includes("payment amount")) return "Vivid (CSV)";
  if (h.includes("auftragskonto") && h.includes("beguenstigter/zahlungspflichtiger")) return "Sparkasse (CSV)";
  if (h.includes("name zahlungsbeteiligter")) return "Volksbank/VR (CSV)";
  if (h.includes("partner name") || (h.includes("payee") && h.includes("amount (eur)"))) return "N26 (CSV)";
  if (h.includes("counterparty name") || h.includes("settlement date")) return "Qonto (CSV)";
  if (h.includes("sender_receiver") || h.includes("booking_date")) return "Kontist (CSV)";
  if (h.includes("zahlungsempfaenger*in") || h.includes("zahlungspflichtige*r")) return "DKB (CSV)";
  return "CSV";
}

function findColumn(headers: string[], field: string): number {
  for (const alias of ALIASES[field]) {
    const i = headers.indexOf(alias);
    if (i >= 0) return i;
  }
  return -1;
}

export function parseBankCsv(text: string, fileName = ""): ParseResult {
  const firstLines = text.split(/\r?\n/).slice(0, 30).join("\n");
  const delimiter = [";", ",", "\t"].map((d) => [d, (firstLines.match(new RegExp(d === "\t" ? "\t" : d, "g")) ?? []).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows = parseCsv(text, delimiter);

  // Kopfzeile: erste Zeile (innerhalb der ersten 30) mit Datums- UND Betragsspalte – überspringt Vorspann-Zeilen
  const headerIdx = rows.slice(0, 30).findIndex((r) => {
    const h = r.map(norm);
    return findColumn(h, "date") >= 0 && (findColumn(h, "amount") >= 0 || (findColumn(h, "debit") >= 0 && findColumn(h, "credit") >= 0));
  });
  if (headerIdx < 0) throw new Error("Spalten nicht erkannt: keine Kopfzeile mit Datum und Betrag gefunden");
  const headers = rows[headerIdx].map(norm);
  const col = Object.fromEntries(Object.keys(ALIASES).map((f) => [f, findColumn(headers, f)])) as Record<string, number>;
  // „name“ als Alias ist zu allgemein, wenn es bereits einen spezifischen Namen gibt
  const format = detectBank(headers);

  // Eigene IBAN aus Vorspann (z. B. „Kontonummer:;DE…“) oder Spalte
  const preamble = rows.slice(0, headerIdx).flat().join(" ");
  let accountIban = normalizeIban(preamble.match(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?\b/)?.[0]);
  // Manche Banken (z. B. Vivid) nennen das eigene Konto nur im Dateinamen: Statement_DE93…_2026-11-01_….csv
  accountIban ??= normalizeIban(fileName.match(/(?<![A-Z0-9])[A-Z]{2}\d{2}[A-Z0-9]{11,30}(?![A-Z0-9])/)?.[0]);

  const warnings: string[] = [];
  const transactions: ParsedTransaction[] = [];
  let skipped = 0;
  const get = (r: string[], f: string) => (col[f] >= 0 ? (r[col[f]] ?? "").trim() : "");

  for (const r of rows.slice(headerIdx + 1)) {
    const date = parseBankDate(get(r, "date"));
    if (!date) { skipped++; continue; }
    const status = get(r, "status").toLowerCase();
    if (status.includes("vorgemerkt") || status === "pending" || status === "declined") { skipped++; continue; }

    let amount: number | null;
    if (col.amount >= 0) {
      amount = parseBankAmount(get(r, "amount"));
      const sign = get(r, "sign").toUpperCase();
      if (amount !== null && (sign === "S" || sign === "D")) amount = -Math.abs(amount);
      if (amount !== null && (sign === "H" || sign === "C")) amount = Math.abs(amount);
    } else {
      const debit = parseBankAmount(get(r, "debit"));
      const credit = parseBankAmount(get(r, "credit"));
      amount = credit ? Math.abs(credit) : debit ? -Math.abs(debit) : null;
    }
    if (amount === null || amount === 0) { skipped++; continue; }

    const own = normalizeIban(get(r, "account"));
    if (own) accountIban ??= own;
    const type = cleanText(get(r, "type"));
    const purpose = cleanText(get(r, "purpose"));
    transactions.push({
      date,
      valueDate: parseBankDate(get(r, "valueDate")),
      amount,
      currency: get(r, "currency").toUpperCase() || "EUR",
      counterpartyName: cleanText(get(r, "name")) || null,
      counterpartyIban: normalizeIban(get(r, "iban")),
      // Buchungstext (z. B. „GUTSCHRIFT“) nur ergänzen, wenn der Verwendungszweck leer ist
      purpose: purpose || type,
      bankReference: cleanText(get(r, "reference")) || null,
      accountIban: own ?? accountIban,
    });
  }
  if (col.name < 0) warnings.push("Keine Spalte für Auftraggeber/Empfänger erkannt – Namensabgleich eingeschränkt");
  if (col.purpose < 0) warnings.push("Keine Spalte für den Verwendungszweck erkannt");
  return { format, accountIban, transactions, skipped, warnings };
}
