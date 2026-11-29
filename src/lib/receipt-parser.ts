import { suggestAccount } from "./skr03";

/**
 * Regelbasierter Parser für Belegtexte (OCR oder PDF-Textebene).
 * Liefert nur Felder, die er mit ausreichender Sicherheit erkannt hat – lieber leer als falsch.
 */

export type TaxLine = { rate: number; net: number; tax: number };

export type ParsedReceipt = {
  supplierName?: string;
  receiptDate?: string; // YYYY-MM-DD
  receiptNumber?: string;
  grossAmount?: number;
  netAmount?: number;
  taxAmount?: number;
  taxRate?: number; // 19 | 7 | 0 – bei mehreren Sätzen der mit der größten Bemessungsgrundlage
  taxLines?: TaxLine[]; // nur bei mehreren Steuersätzen
  skr03Account?: string;
  /** Plausibilität Netto + USt = Brutto erfüllt */
  consistent: boolean;
};

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

// Beträge: 1.234,56 | 1234,56 | 12,5 € (ungewöhnlich) | 1234.56 (englisch)
const AMOUNT_RE = /(?<![\d.,])(-?\d{1,3}(?:[.\s]\d{3})+,\d{2}|-?\d+,\d{2}|-?\d{1,3}(?:,\d{3})+\.\d{2}|-?\d+\.\d{2})(?![\d])/g;

export function parseAmount(raw: string): number | null {
  let s = raw.replace(/\s/g, "");
  if (/,\d{2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const amountsIn = (line: string) =>
  [...line.replace(/\d{1,2}[.,]\d{1,2}[.,]\d{2,4}/g, " ").matchAll(AMOUNT_RE)].map((m) => parseAmount(m[1])).filter((v): v is number => v !== null);

const lastAmount = (line: string) => amountsIn(line).at(-1);

/* ── Datum ─────────────────────────────────────────────────── */

const MONTHS: Record<string, number> = { januar: 1, jan: 1, februar: 2, feb: 2, märz: 3, maerz: 3, mär: 3, mar: 3, april: 4, apr: 4, mai: 5, juni: 6, jun: 6, juli: 7, jul: 7, august: 8, aug: 8, september: 9, sep: 9, sept: 9, oktober: 10, okt: 10, oct: 10, november: 11, nov: 11, dezember: 12, dez: 12, dec: 12 };

function toIso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  if (date.getMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function datesIn(line: string): string[] {
  const out: string[] = [];
  for (const m of line.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/g)) {
    const iso = toIso(+m[3], +m[2], +m[1]);
    if (iso) out.push(iso);
  }
  for (const m of line.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const iso = toIso(+m[1], +m[2], +m[3]);
    if (iso) out.push(iso);
  }
  for (const m of line.matchAll(/\b(\d{1,2})\.?\s+([A-Za-zäÄ]{3,9})\.?\s+(\d{4})\b/g)) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month) {
      const iso = toIso(+m[3], month, +m[1]);
      if (iso) out.push(iso);
    }
  }
  return out;
}

function plausibleDate(iso: string, now: Date) {
  const d = new Date(iso);
  const tomorrow = new Date(now.getTime() + 86_400_000);
  const tenYears = new Date(now.getFullYear() - 10, 0, 1);
  return d <= tomorrow && d >= tenYears;
}

/* ── Lieferant ─────────────────────────────────────────────── */

const LEGAL_FORM = /\b(GmbH(?:\s*&\s*Co\.?\s*KG)?|AG|KG|OHG|UG(?:\s*\(haftungsbeschränkt\))?|e\.\s?K\.|GbR|mbH|SE|PartG(?:\s*mbB)?|Ltd\.?|Inc\.?|S\.à r\.l\.|B\.?V\.?|e\.\s?V\.)(?=\s|$|[,.])/;
const NOT_SUPPLIER = /^(rechnung|quittung|beleg|kassenbon|bon|invoice|receipt|lieferschein|gutschrift|datum|seite|kunde|tel|fax|www\.|http|e-?mail|ust|steuer|iban|bic|summe|gesamt|netto)/i;
const ADDRESS_LIKE = /(\b\d{5}\b\s+\p{L})|(str(\.|aße|asse)\s*\d)|(\bweg\s+\d)|(\bplatz\s+\d)|(\ballee\s+\d)|(\bring\s+\d)/iu;

function findSupplier(lines: string[], exclude: string[]): string | undefined {
  const excluded = (l: string) => exclude.some((e) => e && l.toLowerCase().includes(e.toLowerCase()));
  const head = lines.slice(0, 12).filter((l) => !excluded(l));
  const withForm = head.find((l) => LEGAL_FORM.test(l) && !NOT_SUPPLIER.test(l) && l.length <= 80);
  if (withForm) return clean(withForm);
  const first = head.find((l) => /\p{L}{3,}/u.test(l) && !NOT_SUPPLIER.test(l) && !ADDRESS_LIKE.test(l) && !datesIn(l).length && amountsIn(l).length === 0 && l.length <= 60);
  return first ? clean(first) : undefined;
}

const clean = (s: string) =>
  s
    .replace(/\s*[|·•]\s*.*$/, "") // „Firma · Straße …“
    .replace(/[^\p{L}\p{N}&.,'()\- ]+/gu, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

/* ── Hauptfunktion ─────────────────────────────────────────── */

const GROSS_KW = /(gesamtbetrag|rechnungsbetrag|endbetrag|zahlbetrag|zu\s+zahlen|gesamtsumme|bruttobetrag|brutto|summe|gesamt|total|betrag)/i;
const NET_KW = /(netto|nettobetrag|zwischensumme|net\s+amount|subtotal)/i;
const TAX_KW = /(mwst|mw\.?-?st|ust\.?|umsatzsteuer|mehrwertsteuer|vat|steuer)/i;
const RATE_RE = /(19|16|7|5|0)\s?(?:[.,]0{1,2})?\s?%/;

export function parseReceiptText(text: string, opts: { exclude?: string[]; now?: Date } = {}): ParsedReceipt {
  const now = opts.now ?? new Date();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const result: ParsedReceipt = { consistent: false };

  result.supplierName = findSupplier(lines, opts.exclude ?? []);

  // Datum: zuerst Zeilen mit Schlüsselwort, sonst erstes plausibles Datum
  const dateLines = lines.filter((l) => /(rechnungsdatum|belegdatum|datum|date|vom)\b/i.test(l));
  const date = [...dateLines, ...lines].flatMap(datesIn).find((d) => plausibleDate(d, now));
  if (date) result.receiptDate = date;

  // Belegnummer: spezifische Schlüsselwörter zuerst, das allgemeine „Nr.“ nur als Rückfall.
  // Steuer-, Kunden- und Bankkennungen (USt-IdNr., Kundennr., IBAN …) sind keine Belegnummern.
  const NOT_RECEIPT_NR = /(ust|steuer|st\.?|kunden|mitglieds|id|auftrags|bestell|tel|fax|hrb|iban|bic)[\s.-]*(id)?[\s.-]*(nr|nummer|no)\b|ust-?id|iban|steuernummer/i;
  const specificNr = /(rechnungs?-?\s?(?:nr|nummer|no)|rechnung\s+nr|beleg-?\s?(?:nr|nummer)|bon-?\s?nr|quittungs?-?\s?nr|invoice\s*(?:no|number|#)|transaktions?-?\s?nr)\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9\-/.]{1,30})/i;
  const genericNr = /(?:^|\s)(nr)\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9\-/.]{1,30})/i;
  outer: for (const re of [specificNr, genericNr]) {
    for (const l of lines) {
      if (re === genericNr && NOT_RECEIPT_NR.test(l)) continue;
      const m = l.match(re);
      if (m && /\d/.test(m[2]) && !datesIn(m[2]).length) {
        result.receiptNumber = m[2].replace(/[.,]$/, "");
        break outer;
      }
    }
  }

  // Steuerzeilen je Satz: „MwSt 19% 12,20“, „zzgl. 19 % USt. 3,37 €“, „Netto 7%: 31,12“
  const taxByRate = new Map<number, number>();
  const netByRate = new Map<number, number>();
  for (const l of lines) {
    const rateMatch = l.match(RATE_RE);
    const amount = lastAmount(l);
    if (!rateMatch || amount === undefined) continue;
    const rate = Number(rateMatch[1]);
    if (NET_KW.test(l) && !TAX_KW.test(l.replace(NET_KW, ""))) netByRate.set(rate, round2((netByRate.get(rate) ?? 0) + amount));
    else if (TAX_KW.test(l)) taxByRate.set(rate, round2((taxByRate.get(rate) ?? 0) + amount));
  }

  // Brutto: größter Betrag in Zeilen mit Brutto-Schlüsselwort (ohne Netto-/Steuerzeilen)
  const grossCandidates = lines
    .filter((l) => GROSS_KW.test(l) && !NET_KW.test(l) && !(TAX_KW.test(l) && RATE_RE.test(l)))
    .flatMap(amountsIn)
    .filter((v) => v > 0);
  if (grossCandidates.length) result.grossAmount = Math.max(...grossCandidates);

  // Netto ohne Satzangabe („Summe netto 17,74 €“)
  if (netByRate.size === 0) {
    const netLine = lines.find((l) => NET_KW.test(l) && amountsIn(l).length);
    if (netLine) result.netAmount = lastAmount(netLine);
  }

  const taxRates = [...new Set([...taxByRate.keys(), ...netByRate.keys()])].filter((r) => r === 19 || r === 7 || r === 0);
  if (taxRates.length > 1) {
    // Mehrere Steuersätze (z. B. Bewirtung: Speisen 7 %, Getränke 19 %)
    result.taxLines = taxRates
      .map((rate) => {
        const tax = taxByRate.get(rate) ?? (netByRate.has(rate) ? round2((netByRate.get(rate)! * rate) / 100) : 0);
        const net = netByRate.get(rate) ?? (rate > 0 ? round2((tax * 100) / rate) : 0);
        return { rate, net, tax };
      })
      .sort((a, b) => b.rate - a.rate);
    result.taxAmount = round2(result.taxLines.reduce((s, t) => s + t.tax, 0));
    result.netAmount = round2(result.taxLines.reduce((s, t) => s + t.net, 0));
    result.taxRate = [...result.taxLines].sort((a, b) => b.net - a.net)[0].rate;
  } else if (taxRates.length === 1) {
    const rate = taxRates[0];
    result.taxRate = rate;
    if (taxByRate.has(rate)) result.taxAmount = taxByRate.get(rate);
    if (netByRate.has(rate)) result.netAmount = netByRate.get(rate);
  } else {
    const anyRate = text.match(RATE_RE);
    if (anyRate && [19, 7, 0].includes(Number(anyRate[1]))) result.taxRate = Number(anyRate[1]);
    else if (/steuerfrei|§\s?19\s?ustg|kleinunternehmer|§\s?4\s?nr/i.test(text)) result.taxRate = 0;
  }

  // Fehlende Werte ergänzen
  const { grossAmount: g, netAmount: n, taxAmount: t, taxRate: r } = result;
  if (g !== undefined && t !== undefined && n === undefined) result.netAmount = round2(g - t);
  else if (n !== undefined && t !== undefined && g === undefined) result.grossAmount = round2(n + t);
  else if (g !== undefined && n !== undefined && t === undefined) result.taxAmount = round2(g - n);
  else if (g !== undefined && r !== undefined && n === undefined && t === undefined) {
    result.netAmount = round2(g / (1 + r / 100));
    result.taxAmount = round2(g - result.netAmount);
  }

  // Satz aus Netto/Steuer ableiten, falls nicht im Text
  if (result.taxRate === undefined && result.netAmount && result.taxAmount !== undefined) {
    const ratio = (result.taxAmount / result.netAmount) * 100;
    const nearest = [19, 7, 0].find((x) => Math.abs(x - ratio) < 0.6);
    if (nearest !== undefined) result.taxRate = nearest;
  }

  result.consistent =
    result.grossAmount !== undefined &&
    result.netAmount !== undefined &&
    result.taxAmount !== undefined &&
    Math.abs(result.netAmount + result.taxAmount - result.grossAmount) <= 0.02;

  // Unplausibles Brutto (z. B. „Gegeben 100,00“) verwerfen, wenn Netto+USt eindeutig sind
  if (!result.consistent && result.netAmount !== undefined && result.taxAmount !== undefined) {
    const computed = round2(result.netAmount + result.taxAmount);
    if (grossCandidates.some((v) => Math.abs(v - computed) <= 0.02)) {
      result.grossAmount = computed;
      result.consistent = true;
    }
  }

  // Über 800 € netto kein GWG-Vorschlag (dann Abschreibung), siehe skr03.ts
  const account = suggestAccount(text, result.supplierName, result.netAmount ?? result.grossAmount ?? null);
  if (account) result.skr03Account = account;
  return result;
}
