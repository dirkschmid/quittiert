/**
 * Nummernvorlagen für Rechnungen, Angebote und Stornorechnungen – rein und clientseitig nutzbar
 * (Vorschau in Einstellungen und Editor). Die Vergabe selbst passiert in lib/numbering.ts.
 *
 * Platzhalter:
 *   {COMPANY}   eigenes Firmenkürzel (CompanySettings.companyShortCode), z. B. ABC
 *   {CUSTOMER}  Kürzel des Kunden (optional, für eigene Vorlagen)
 *   YYYY YY MM DD   Datum des Dokuments
 *   {SEQ4}      fortlaufende Zahl mit 4 Stellen (3–6 möglich: {SEQ3} … {SEQ6})
 *
 * Der Zähler gilt global je Dokumentart und läuft über alle Tage und Jahre weiter (lib/numbering.ts):
 * EM-R-20261113-0001, EM-R-20261114-0002, … Jede Nummer ist damit eindeutig (§ 14 Abs. 4 Nr. 4 UStG).
 */

export type NumberedType = "INVOICE" | "QUOTE" | "CANCELLATION";

export const DEFAULT_NUMBER_TEMPLATES: Record<NumberedType, string> = {
  INVOICE: "{COMPANY}-R-YYYYMMDD-{SEQ4}",
  QUOTE: "{COMPANY}-A-YYYYMMDD-{SEQ4}",
  CANCELLATION: "{COMPANY}-S-YYYYMMDD-{SEQ4}",
};

export type NumberContext = { company: string; customer?: string | null; date: Date };

const TOKENS = /\{COMPANY\}|\{CUSTOMER\}|\{SEQ([3-6])\}|YYYY|YY|MM|DD/g;
const pad = (n: number, len = 2) => String(n).padStart(len, "0");

/** Ersetzt alle Platzhalter in einem Durchgang (eingesetzte Werte werden nicht erneut ersetzt, „MM“ im Kürzel bleibt). */
export function renderNumber(template: string, ctx: NumberContext, seq: number | string): string {
  const d = ctx.date;
  return template.replace(TOKENS, (token, seqLen?: string) => {
    if (seqLen) return typeof seq === "number" ? pad(seq, Number(seqLen)) : String(seq).repeat(Number(seqLen)).slice(0, Number(seqLen));
    switch (token) {
      case "{COMPANY}": return ctx.company;
      case "{CUSTOMER}": return ctx.customer || "KUNDE";
      case "YYYY": return String(d.getFullYear());
      case "YY": return String(d.getFullYear()).slice(2);
      case "MM": return pad(d.getMonth() + 1);
      case "DD": return pad(d.getDate());
      default: return token;
    }
  });
}

/** Alles außer dem Zähler – Schlüssel des Nummernkreises. */
export const numberStem = (template: string, ctx: NumberContext) => renderNumber(template, ctx, "#");

/** Regulärer Ausdruck für Nummern nach dieser Vorlage, der Zähler steht in der Gruppe „seq“. */
export function numberPattern(template: string): RegExp {
  let source = "";
  let last = 0;
  for (const m of template.matchAll(TOKENS)) {
    source += template.slice(last, m.index).replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
    const t = m[0];
    source += m[1] ? `(?<seq>\\d{${m[1]},})` : t === "YYYY" ? "\\d{4}" : t === "{COMPANY}" || t === "{CUSTOMER}" ? "[A-Z0-9]+" : "\\d{2}";
    last = m.index! + t.length;
  }
  source += template.slice(last).replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
  return new RegExp(`^${source}$`);
}

export const usesCustomerCode = (template: string) => template.includes("{CUSTOMER}");

/** Prüft eine Vorlage; liefert eine Fehlermeldung oder null. */
export function validateNumberTemplate(template: string): string | null {
  const t = template.trim();
  if (!t) return "Vorlage fehlt";
  if (t.length > 40) return "Höchstens 40 Zeichen";
  const seqs = t.match(/\{SEQ[3-6]\}/g) ?? [];
  if (seqs.length !== 1) return "Genau ein Zähler {SEQ3} bis {SEQ6} nötig, z. B. {SEQ4}";
  const rest = t.replace(TOKENS, "");
  if (/[{}]/.test(rest)) return "Unbekannter Platzhalter. Erlaubt: {COMPANY}, {CUSTOMER}, YYYY, YY, MM, DD, {SEQ4}";
  if (!/^[A-Z0-9\-_/.]*$/.test(rest)) return "Nur Großbuchstaben, Ziffern und - _ / . als feste Zeichen";
  return null;
}

/** Kürzel: 2–3 Großbuchstaben. */
export const isCompanyCode = (v: string) => /^[A-Z]{2,3}$/.test(v);

/**
 * Vorschlag für das eigene Firmenkürzel aus dem Firmennamen: Initialen ohne Rechtsform, bei einem Wort die
 * ersten drei Buchstaben, höchstens drei Zeichen. „Muster Digital GmbH“ → MD · „Erika Muster“ → EM · „Hetzner“ → HET
 */
export function suggestCompanyCode(name: string | null | undefined): string {
  const words = (name ?? "")
    .replace(/\b(gmbh|ag|kg|ohg|ug|mbh|gbr|e\.?\s?k\.?|e\.?\s?v\.?|se|partg|ltd|inc|co|und|&)\b\.?/gi, " ")
    .replace(/ä/gi, "AE").replace(/ö/gi, "OE").replace(/ü/gi, "UE").replace(/ß/g, "SS")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter(Boolean);
  const code = words.length >= 2 ? words.slice(0, 3).map((w) => w[0]).join("") : (words[0] ?? "").slice(0, 3);
  return code.length >= 2 ? code : (code + "FA").slice(0, 2);
}
