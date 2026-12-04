import type { ParsedTransaction, ParseResult } from "./types";
import { cleanText, normalizeIban, parseBankAmount, parseBankDate, type DateOrder, type DecimalMark } from "./normalize";

/**
 * Bank-CSV lesen. Ein einziger Weg: Eine Spaltenzuordnung (CsvMapping) sagt, welche Spalte was enthält. Die
 * automatische Erkennung erzeugt die Zuordnung aus bekannten Spaltennamen; unbekannte Formate ordnet man selbst zu
 * und merkt sie als Bankprofil. Rein und ohne Node-APIs, läuft auch im Browser (Live-Vorschau beim Zuordnen).
 */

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

export const DELIMITERS = [";", ",", "\t", "|"] as const;

/** Trennzeichen: das häufigste in den ersten Zeilen. */
export function detectDelimiter(text: string): string {
  const head = text.split(/\r?\n/).slice(0, 30).join("\n");
  return DELIMITERS.map((d) => [d, head.split(d).length - 1] as const).sort((a, b) => b[1] - a[1])[0][0];
}

export const normalizeHeader = (h: string) =>
  h.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/["' ]/g, "").replace(/\s+/g, " ").trim();

/** Kennung einer Kopfzeile: an ihr erkennt quittiert ein gemerktes Bankprofil wieder. */
export const headerSignature = (headers: string[]) => headers.map(normalizeHeader).join("|");

/** Felder, die eine Spalte bekommen können. */
export type MappedField = "date" | "valueDate" | "amount" | "debit" | "credit" | "sign" | "name" | "payer" | "payee" | "iban" | "purpose" | "type" | "currency" | "reference" | "account" | "status";
export type SingleField = Exclude<MappedField, "purpose">;

export type CsvMapping = {
  /** Spaltenindex je Feld, null = keine Spalte. `purpose` darf mehrere Spalten zusammenfassen. */
  columns: Partial<Record<SingleField, number | null>> & { purpose?: number[] };
  dateOrder: DateOrder;
  decimal: DecimalMark;
};

export type CsvSettings = { delimiter: string; headerRow: number };

/** Spaltennamen (normalisiert) je Feld. Reihenfolge = Vorrang. */
const ALIASES: Record<MappedField, string[]> = {
  date: ["buchungstag", "buchungsdatum", "booking date", "booking_date", "date", "datum", "settlement date (utc)", "settlement date", "operation date (utc)", "transaction date", "completed date", "date completed (utc)", "buchung"],
  valueDate: ["valutadatum", "valuta", "wertstellung", "wertstellungsdatum", "wertstellung (valuta)", "wert", "value date", "value_date"],
  amount: ["betrag", "betrag (eur)", "betrag (€)", "amount (eur)", "total amount (incl. vat)", "total amount", "amount", "umsatz", "umsatz in eur", "betrag in eur", "amount eur", "payment amount", "netto"],
  debit: ["soll", "debit", "ausgang", "belastung"],
  credit: ["haben", "credit", "eingang", "gutschrift"],
  sign: ["soll/haben", "s/h", "soll / haben"],
  name: [
    "beguenstigter/zahlungspflichtiger", "name zahlungsbeteiligter", "partner name", "payee", "counterparty name", "counterparty",
    "empfaenger/absender", "sender_receiver", "auftraggeber/empfaenger", "auftraggeber / beguenstigter", "beguenstigter / auftraggeber", "empfaenger", "name",
  ],
  // Getrennte Spalten: Bei Eingängen zählt der Zahler, bei Ausgängen der Empfänger (in der anderen steht man selbst)
  payer: ["zahlungspflichtige*r", "payer name", "payer"],
  payee: ["zahlungsempfaenger*in", "payee name"],
  iban: ["kontonummer/iban", "iban zahlungsbeteiligter", "partner iban", "counterparty iban", "beneficiary iban", "payee account number", "iban / kontonummer", "iban", "account number", "kontonummer"],
  purpose: ["verwendungszweck", "payment reference", "reference", "description", "purpose", "beschreibung", "betreff", "message", "booking text"],
  type: ["buchungstext", "umsatzart", "umsatztyp", "vorgang", "transaction type", "type", "typ"],
  currency: ["waehrung", "currency", "wahrung", "payment currency"],
  reference: ["kundenreferenz (end-to-end)", "end-to-end-referenz", "end-to-end-id", "kundenreferenz", "transaction id", "transaktionscode", "transaktions-id", "transferwise id", "id"],
  account: ["auftragskonto", "iban auftragskonto", "iban kontoinhaber", "account iban", "kontonummer auftragskonto"],
  status: ["status", "state", "info"],
};

/** Bekannte Banken an typischen Spaltennamen; nur für die Anzeige („Sparkasse (CSV)“). */
function detectBank(h: string): string {
  if (h.includes("completed date") && h.includes("payment amount")) return "Vivid (CSV)";
  if (h.includes("auftragskonto") && h.includes("beguenstigter/zahlungspflichtiger")) return "Sparkasse (CSV)";
  if (h.includes("name zahlungsbeteiligter")) return "Volksbank/VR (CSV)";
  if (h.includes("partner name") || (h.includes("payee") && h.includes("amount (eur)"))) return "N26 (CSV)";
  if (h.includes("counterparty name") || h.includes("settlement date")) return "Qonto (CSV)";
  if (h.includes("sender_receiver") || h.includes("booking_date")) return "Kontist (CSV)";
  if (h.includes("zahlungsempfaenger*in") || h.includes("zahlungspflichtige*r")) return "DKB (CSV)";
  if (h.includes("auftraggeber/empfaenger") && h.includes("buchung") && h.includes("saldo")) return "ING (CSV)";
  if (h.includes("iban kontoinhaber") && h.includes("umsatzart")) return "Commerzbank (CSV)";
  if (h.includes("beguenstigter / auftraggeber") && h.includes("glaeubiger id")) return "Deutsche Bank / Fyrst (CSV)";
  if (h.includes("beguenstigter / auftraggeber")) return "Postbank (CSV)";
  if (h.includes("wertstellung (valuta)") && h.includes("umsatz in eur")) return "comdirect (CSV)";
  if (h.includes("date completed (utc)") && h.includes("total amount")) return "Revolut Business (CSV)";
  if (h.includes("transferwise id")) return "Wise (CSV)";
  if (h.includes("transaktionscode") && h.includes("brutto")) return "PayPal (CSV)";
  if (h.includes("counterparty") && h.includes("team member")) return "Holvi (CSV)";
  return "CSV";
}

function findColumn(headers: string[], field: MappedField, taken: Set<number>): number {
  for (const alias of ALIASES[field]) {
    const i = headers.findIndex((h, idx) => h === alias && !taken.has(idx));
    if (i >= 0) return i;
  }
  return -1;
}

/** Zuordnung aus bekannten Spaltennamen; null, wenn Datum oder Betrag fehlen. */
export function autoMapping(rawHeaders: string[]): CsvMapping | null {
  const headers = rawHeaders.map(normalizeHeader);
  const taken = new Set<number>();
  const pick = (f: MappedField) => {
    const i = findColumn(headers, f, taken);
    if (i < 0) return null;
    taken.add(i);
    return i;
  };
  // Spezifische Felder zuerst, damit allgemeine Namen („name“, „id“, „type“) für die übrigen bleiben
  const date = pick("date");
  const valueDate = pick("valueDate");
  const account = pick("account");
  const amount = pick("amount");
  // Soll/Haben auch neben „Betrag“: Manche Banken füllen je Zeile nur das eine oder das andere
  const debit = pick("debit");
  const credit = pick("credit");
  if (date === null || (amount === null && (debit === null || credit === null))) return null;
  const sign = pick("sign");
  const iban = pick("iban");
  const payer = pick("payer");
  const payee = pick("payee");
  const name = pick("name");
  // Verwendungszweck: alle passenden Spalten (z. B. Description und Reference), höchstens drei
  const purpose: number[] = [];
  for (let i = pick("purpose"); i !== null && purpose.length < 3; i = pick("purpose")) purpose.push(i);
  purpose.sort((a, b) => a - b); // in der Reihenfolge der Datei
  const currency = pick("currency");
  const reference = pick("reference");
  const type = pick("type");
  const status = pick("status");
  return {
    columns: { date, valueDate, amount, debit, credit, sign, name, payer, payee, iban, purpose, type, currency, reference, account, status },
    dateOrder: "auto",
    decimal: "auto",
  };
}

export type CsvInspection = {
  settings: CsvSettings;
  rows: string[][];
  headers: string[];
  /** Zuordnung aus bekannten Spaltennamen, null = unbekanntes Format */
  mapping: CsvMapping | null;
  format: string;
  signature: string;
};

/**
 * Datei ansehen: Trennzeichen, Kopfzeile (erste Zeile mit Datum und Betrag, sonst die erste mit den meisten
 * Spalten) und eine vorgeschlagene Zuordnung. `settings` überschreibt die Erkennung (Ansicht „Zuordnen“).
 */
export function inspectBankCsv(text: string, settings?: Partial<CsvSettings>): CsvInspection {
  const delimiter = settings?.delimiter ?? detectDelimiter(text);
  const rows = parseCsv(text, delimiter);
  let headerRow = settings?.headerRow ?? rows.slice(0, 30).findIndex((r) => autoMapping(r) !== null);
  if (headerRow < 0) {
    // Unbekannt: Die erste Zeile mit der größten Spaltenzahl unter den ersten 30 ist meist die Kopfzeile
    const widest = Math.max(0, ...rows.slice(0, 30).map((r) => r.length));
    headerRow = Math.max(0, rows.findIndex((r) => r.length === widest));
  }
  headerRow = Math.min(Math.max(0, headerRow), Math.max(0, rows.length - 1));
  const headers = rows[headerRow] ?? [];
  return {
    settings: { delimiter, headerRow },
    rows,
    headers,
    mapping: autoMapping(headers),
    format: detectBank(headers.map(normalizeHeader).join("|")),
    signature: headerSignature(headers),
  };
}

/** Umsätze nach einer Zuordnung lesen. */
export function parseCsvWithMapping(text: string, settings: CsvSettings, mapping: CsvMapping, opts: { fileName?: string; format?: string } = {}): ParseResult {
  const rows = parseCsv(text, settings.delimiter);
  const c = mapping.columns;
  const col = (f: SingleField) => c[f] ?? -1;
  const get = (r: string[], f: SingleField) => (col(f) >= 0 ? (r[col(f)] ?? "").trim() : "");
  // Dezimalzeichen einmal für die ganze Datei: „1.190“ (DKB, glatte Beträge) ist neben „-19,95“ ein Tausenderpunkt
  const amountCols = (["amount", "debit", "credit"] as const).map(col).filter((i) => i >= 0);
  const decimal = mapping.decimal === "auto" ? detectDecimal(rows.slice(settings.headerRow + 1).flatMap((r) => amountCols.map((i) => r[i] ?? ""))) : mapping.decimal;
  const amountOf = (s: string) => parseBankAmount(s, decimal);

  // Eigene IBAN aus dem Vorspann (z. B. „Kontonummer:;DE…“) oder aus dem Dateinamen (z. B. Vivid)
  const preamble = rows.slice(0, settings.headerRow).flat().join(" ");
  let accountIban = normalizeIban(preamble.match(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?\b/)?.[0]);
  accountIban ??= normalizeIban(opts.fileName?.match(/(?<![A-Z0-9])[A-Z]{2}\d{2}[A-Z0-9]{11,30}(?![A-Z0-9])/)?.[0]);

  const transactions: ParsedTransaction[] = [];
  let skipped = 0;
  for (const r of rows.slice(settings.headerRow + 1)) {
    const date = parseBankDate(get(r, "date"), mapping.dateOrder);
    if (!date) { skipped++; continue; }
    const status = get(r, "status").toLowerCase();
    if (status.includes("vorgemerkt") || ["pending", "declined", "reverted", "failed", "ausstehend", "storniert"].includes(status)) { skipped++; continue; }

    let amount = col("amount") >= 0 ? amountOf(get(r, "amount")) : null;
    if (amount !== null) {
      const sign = get(r, "sign").toUpperCase();
      if (sign === "S" || sign === "D") amount = -Math.abs(amount);
      if (sign === "H" || sign === "C") amount = Math.abs(amount);
    } else {
      const debit = amountOf(get(r, "debit"));
      const credit = amountOf(get(r, "credit"));
      amount = credit ? Math.abs(credit) : debit ? -Math.abs(debit) : null;
    }
    if (amount === null || amount === 0) { skipped++; continue; }

    const own = normalizeIban(get(r, "account"));
    if (own) accountIban ??= own;
    const type = cleanText(get(r, "type"));
    const purpose = cleanText((c.purpose ?? []).map((i) => (r[i] ?? "").trim()).filter(Boolean).join(" "));
    transactions.push({
      date,
      valueDate: parseBankDate(get(r, "valueDate"), mapping.dateOrder),
      amount,
      currency: get(r, "currency").toUpperCase() || "EUR",
      counterpartyName: cleanText((amount > 0 ? get(r, "payer") : get(r, "payee")) || get(r, "name")) || nameFromText(purpose || type),
      counterpartyIban: normalizeIban(get(r, "iban")),
      // Buchungstext (z. B. „GUTSCHRIFT“) nur ergänzen, wenn der Verwendungszweck leer ist
      purpose: purpose || type,
      bankReference: cleanText(get(r, "reference")) || null,
      accountIban: own ?? accountIban,
    });
  }
  const warnings: string[] = [];
  if (col("name") < 0 && col("payer") < 0 && col("payee") < 0) warnings.push("Keine Spalte für Auftraggeber/Empfänger erkannt – Namensabgleich eingeschränkt");
  if (!c.purpose?.length) warnings.push("Keine Spalte für den Verwendungszweck erkannt");
  return { format: opts.format ?? "CSV", accountIban, transactions, skipped, warnings };
}

/** Dezimalzeichen aus allen Beträgen einer Spalte; „auto“, wenn sie es nicht verraten. */
export function detectDecimal(values: string[]): "," | "." | "auto" {
  let comma = 0;
  let dot = 0;
  let thousandsDot = 0;
  for (const raw of values) {
    const v = raw.replace(/[\s€+-]|EUR/gi, "");
    if (/,\d{1,2}$/.test(v)) comma++;
    else if (/\.\d{1,2}$/.test(v)) dot++;
    else if (/^\d{1,3}(\.\d{3})+$/.test(v)) thousandsDot++;
  }
  if (comma > dot) return ",";
  if (dot > comma) return ".";
  return thousandsDot > 0 ? "," : "auto";
}

/** Name aus dem Buchungstext, wenn die Bank keine eigene Spalte hat (z. B. comdirect: „Auftraggeber: X Buchungstext: …“). */
export function nameFromText(text: string): string | null {
  const m = text.match(/(?:Auftraggeber|Empf(?:ä|ae)nger|Zahlungspflichtiger|Beg(?:ü|ue)nstigter)\s*:\s*(.+?)(?=\s+(?:Buchungstext|Kto\/IBAN|IBAN|BLZ\/BIC|BIC|Verwendungszweck|Ref\.?)\s*:|$)/i);
  return m ? cleanText(m[1]) || null : null;
}

/** Automatisch: Kopfzeile und Spalten aus bekannten Namen. Unbekannt → Fehler (dann selbst zuordnen). */
export function parseBankCsv(text: string, fileName = ""): ParseResult {
  const ins = inspectBankCsv(text);
  if (!ins.mapping) throw new Error("Spalten nicht erkannt: keine Kopfzeile mit Datum und Betrag gefunden");
  return parseCsvWithMapping(text, ins.settings, ins.mapping, { fileName, format: ins.format });
}
