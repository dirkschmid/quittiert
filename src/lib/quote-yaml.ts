import { blockLine, DEFAULT_CONDITION_BLOCKS, type ConditionBlockData } from "@/features/conditions/blocks";
import { JSON_SCHEMA, load, YAMLException } from "js-yaml";
import { newSection, type DocumentStructure, type QuotePart, type QuoteSection } from "@/features/documents/structure";
import { paymentPlanSchema, type PaymentPlan } from "@/features/documents/payment-plan";
import type { DraftItem } from "@/features/documents/types";

/**
 * YAML-Angebote aus dem Chat (Claude) → Angebotsentwurf mit Gliederung. Rein und ohne Datenbank: Kunde und Sätze
 * löst die Server-Action auf (features/documents/yaml-import.ts). Format und Beispiel: docs/angebot-yaml.md.
 *
 * Bewusst tolerant: deutsche Schlüssel mit und ohne Umlaute, Listen oder einzelne Texte, Positionen als Array
 * (["Text", "Fortsetzung", 6] → „Text, Fortsetzung“, Menge 6), als Tages-Objekt ({ tag, leistung, menge }) oder als
 * Objekt mit Feldern. Mengenspannen („5-7“) und `art: richtwert` werden zu unverbindlichen Richtwert-Positionen.
 * `art: pauschale` ohne Betrag: Pauschale = Stunden × Satz (wie im Angebots-PDF „Pauschale (ca. 9 h)“).
 */

export type RateKey = "stundensatz_event" | "stundensatz_beratung" | "tagessatz" | (string & {});
export type Rates = Record<string, number>;

export type YamlCustomer = {
  shortCode: string;
  name: string;
  contact: string;
  street: string;
  zip: string;
  city: string;
  countryCode: string;
  email: string;
  phone: string;
  vatId: string;
};

export type QuoteSummary = {
  fixed: number;
  estMin: number;
  estMax: number;
  options: { key: string; title: string; amount: number; cycle: "" | "MONTH" | "YEAR" }[];
  recurring: { key: string; title: string; amount: number; cycle: "" | "MONTH" | "YEAR" }[];
};

export type YamlQuote = {
  /** Format 3: `art: angebot` (Standard) oder `art: rechnung` */
  kind: "QUOTE" | "INVOICE";
  /** Rechnung: Angebotsnummer aus `bezug` ("" = frei stehend) */
  quoteRef: string;
  /** Rechnung: Leistungszeitraum (YYYY-MM-DD), aus `leistungszeitraum: 2026-11` oder { von, bis } */
  servicePeriod: { start: string; end: string } | null;
  /** Rechnung: Zahlungsziel in Tagen, sonst Kunde bzw. Einstellungen */
  dueDays: number | null;
  customer: YamlCustomer;
  subject: string;
  introText: string;
  closingText: string;
  issueDate: string;
  validUntil: string;
  validDays: number | null;
  structure: DocumentStructure;
  items: Omit<DraftItem, "key" | "taxRate" | "taxCategory">[];
  /** Absender laut YAML – nur zur Information, maßgeblich sind die Firmendaten in den Einstellungen */
  sender: { name: string; street: string; city: string; phone: string; email: string } | null;
  /** Summen nach Art (netto): verbindlich, Richtwerte als Spanne, Optionen, wiederkehrende Beträge */
  summary: QuoteSummary;
  /** Probleme, die du prüfen solltest */
  warnings: string[];
  /** Hinweise ohne Handlungsbedarf (z. B. ignorierte Felder) */
  info: string[];
};

export type ParseOptions = {
  /** Sätze aus den Einstellungen; `saetze` im YAML überschreiben sie */
  rates: Rates;
  paymentTermDays?: number;
  smallBusiness?: boolean;
  /** Einzelunternehmer: Textbausteine in der Ich-Form („Ich arbeite …“), sonst „wir“ */
  firstPerson?: boolean;
  /** Textbausteine aus den Einstellungen für `konditionen.bausteine`; ohne Angabe der Grundbestand */
  blocks?: Pick<ConditionBlockData, "key" | "title" | "text">[];
};

export class QuoteYamlError extends Error {}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** Schlüssel vergleichen ohne Groß-/Kleinschreibung, Umlaute, Leer- und Bindestriche */
const norm = (k: string) =>
  k
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[\s-]+/g, "_");

function pick(o: unknown, ...keys: string[]): unknown {
  if (!isObj(o)) return undefined;
  const wanted = keys.map(norm);
  for (const [k, v] of Object.entries(o)) if (wanted.includes(norm(k)) && v !== null && v !== undefined) return v;
  return undefined;
}

const str = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (Array.isArray(v)) return v.map(str).filter(Boolean).join("\n");
  if (isObj(v)) return Object.values(v).map(str).filter(Boolean).join(" · ");
  return "";
};
const text = (o: unknown, ...keys: string[]) => str(pick(o, ...keys));

/** Liste aus Text oder Liste (auch verschachtelt); leere Einträge entfallen */
function list(v: unknown): string[] {
  if (v === undefined || v === null) return [];
  if (Array.isArray(v)) return v.flatMap((x) => (Array.isArray(x) ? [x.map(str).filter(Boolean).join(" – ")] : [str(x)])).filter(Boolean);
  if (isObj(v)) return Object.entries(v).map(([k, x]) => `${k}: ${str(x)}`);
  return str(v)
    .split(/\n+/)
    .map((x) => x.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}

/** Zahl aus 6, "6", "6,5", "1.200,50" */
/**
 * `zahlungsplan`: Abschläge mit `anteil` (30 oder „30 %“) oder `betrag` (netto), `anlass`, optional `datum`; dazu
 * `schluss` (Anlass der Schlussrechnung). Auch als reine Liste der Abschläge. Unlesbares wird gemeldet, nicht erfunden.
 */
function parsePaymentPlan(raw: unknown, warnings: string[]): PaymentPlan | null {
  if (raw === undefined || raw === null) return null;
  const obj = Array.isArray(raw) ? { abschlaege: raw } : raw;
  const ratesRaw = pick(obj, "abschlaege", "abschläge", "raten", "rates");
  if (!Array.isArray(ratesRaw) || ratesRaw.length === 0) {
    warnings.push("zahlungsplan ohne Abschläge, ignoriert (abschlaege: [ { anteil: 30, anlass: bei Auftrag } ]).");
    return null;
  }
  const rates = ratesRaw.map((r) => {
    const share = pick(r, "anteil", "prozent", "percent");
    const amount = pick(r, "betrag", "amount");
    const value = toNumber(typeof share === "string" ? share.replace("%", "") : (share ?? amount));
    return { label: str(pick(r, "anlass", "wann", "label")), kind: share !== undefined ? ("percent" as const) : ("amount" as const), value: value ?? 0, due: fmtDate(pick(r, "datum", "faellig", "due")) };
  });
  const parsed = paymentPlanSchema.safeParse({ rates, finalLabel: str(pick(obj, "schluss", "schlussrechnung", "rest", "final")) });
  if (!parsed.success || rates.some((r) => r.value <= 0)) {
    warnings.push("zahlungsplan nicht lesbar: jeder Abschlag braucht anteil (Prozent) oder betrag (netto).");
    return null;
  }
  return parsed.data;
}

export function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let s = v.trim().replace(/\s|€/g, "");
  if (!/^-?[\d.,]+$/.test(s)) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Menge oder Spanne: 6 · "6,5" · "5-7" · "5–7" · "5 bis 7" */
export function parseQuantity(v: unknown): { min: number; max: number | null } | null {
  const single = toNumber(v);
  if (single !== null) return { min: single, max: null };
  if (typeof v !== "string") return null;
  const m = v.trim().match(/^([\d.,]+)\s*(?:-|–|—|bis)\s*([\d.,]+)\s*([a-zäöü.]*)$/i);
  if (!m) return null;
  const a = toNumber(m[1]);
  const b = toNumber(m[2]);
  if (a === null || b === null) return null;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

/** Einheit (Text) → UN/ECE-Code */
function unitCode(v: string): string | null {
  const u = norm(v).replace(/\./g, "");
  if (["h", "std", "stunde", "stunden", "hur", "hour", "hours"].includes(u)) return "HUR";
  if (["tag", "tage", "d", "day", "days", "tt", "pt", "personentag", "personentage"].includes(u)) return "DAY";
  if (["pauschal", "pauschale", "psch", "ls", "pauschalpreis"].includes(u)) return "LS";
  if (["stk", "stueck", "st", "c62", "x", "mal"].includes(u)) return "C62";
  if (["monat", "monate", "mon"].includes(u)) return "MON";
  return null;
}

type Kind = "hours" | "days" | "flat";
function kindOf(art: string): Kind | null {
  const a = norm(art);
  if (/^(stunde|stunden|h|std|aufwand|nach_aufwand|stundenbasis)$/.test(a)) return "hours";
  if (/^(tag|tage|tagessatz|tagessaetze|personentage)$/.test(a)) return "days";
  if (/^(pauschal|pauschale|festpreis|fix)$/.test(a)) return "flat";
  return null;
}

const fmtDate = (v: unknown): string => {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = str(v);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return s;
  const de = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  return de ? `${de[3]}-${de[2].padStart(2, "0")}-${de[1].padStart(2, "0")}` : "";
};

/** Für Eingabefelder: ohne Tausenderpunkt („1000“, nicht „1.000“ – das läse parseDecimal als 1) */
const de = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 4, useGrouping: false });
const money = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 4, useGrouping: false });

/**
 * Textbausteine für `konditionen.bausteine` (auch `standard`): aus den Einstellungen, als „**Titel:** Text“.
 * Platzhalter wie {zahlungsziel} bleiben stehen, das Dokument füllt sie. Der Umsatzsteuer-Hinweis folgt den Einstellungen.
 */
function standardCondition(key: string, o: ParseOptions): string | null {
  const k = norm(key);
  if (k.startsWith("ust") || k === "umsatzsteuer" || k === "kleinunternehmer")
    return o.smallBusiness
      ? "**Umsatzsteuer:** Gemäß § 19 UStG wird keine Umsatzsteuer berechnet."
      : "**Umsatzsteuer:** Alle Beträge verstehen sich zuzüglich der gesetzlichen Umsatzsteuer.";
  const alias: Record<string, string> = { zahlungsziel: "zahlung", fristen: "termine", aenderung: "aenderungen" };
  const blocks = o.blocks ?? DEFAULT_CONDITION_BLOCKS;
  const b = blocks.find((x) => norm(x.key) === (alias[k] ?? k));
  return b ? blockLine(b) : null;
}

/** Anschrift als Liste ["Straße 1", "12345 Ort"] oder Text mit Zeilenumbrüchen */
function splitAddress(v: unknown): { street: string; zip: string; city: string } {
  const lines = (Array.isArray(v) ? v.map(str) : str(v).split(/\n|,\s*(?=\d{4,5}\s)/)).map((x) => x.trim()).filter(Boolean);
  const last = lines.at(-1) ?? "";
  const m = last.match(/^(?:D-)?(\d{4,5})\s+(.+)$/);
  return m ? { street: lines.slice(0, -1).join(", "), zip: m[1], city: m[2] } : { street: lines.join(", "), zip: "", city: "" };
}

const SECTION_KEYS = new Set(
  [
    "kennung", "key", "id", "nr", "titel", "title", "name", "art", "typ", "abrechnung", "type", "preis", "preisart", "verbindlichkeit", "takt", "intervall", "im_voraus",
    "betrag", "pauschale", "pauschalpreis", "festpreis", "satz", "stundensatz", "rate", "einheit", "abrechnungsart", "leistungen", "positionen", "posten", "items", "tage",
    "programm", "zeitraum", "zeit", "termin", "datum", "wann", "meta", "beschreibung", "description", "text", "ziel", "ergebnis", "ergebnisse", "result", "lieferung",
    "hinweise", "hinweis", "notes", "rechnung", "abrechnung_info", "rechnungsstellung", "billing", "richtwert", "unverbindlich", "option", "festlegung", "summe_label",
    "kosten_titel", "nur_leistung",
  ].map(norm),
);

/**
 * YAML-Text → Angebot. Wirft QuoteYamlError bei unlesbarem YAML oder fehlenden Kerndaten; alles andere landet
 * als Hinweis in `warnings` bzw. `info`.
 */
export function parseQuoteYaml(source: string, options: ParseOptions | Rates): YamlQuote {
  const o: ParseOptions = "rates" in options && typeof options.rates === "object" ? (options as ParseOptions) : { rates: options as Rates };
  let root: unknown;
  try {
    // JSON_SCHEMA: Datumsangaben bleiben Text, keine Überraschungen mit 08 als Oktalzahl
    root = load(source, { schema: JSON_SCHEMA });
  } catch (e) {
    const msg = e instanceof YAMLException ? `${e.reason}${e.mark ? ` (Zeile ${e.mark.line + 1})` : ""}` : "unbekannter Fehler";
    throw new QuoteYamlError(`YAML nicht lesbar: ${msg}`);
  }
  if (!isObj(root)) throw new QuoteYamlError("Erwartet wird ein YAML-Objekt mit kunde, angebot und teile.");

  const warnings: string[] = [];
  const info: string[] = [];
  /** Fehler verhindern den Import (sonst würde ein falsches Angebot entstehen) */
  const errors: string[] = [];
  const summary: QuoteSummary = { fixed: 0, estMin: 0, estMax: 0, options: [], recurring: [] };
  const quote = pick(root, "angebot", "offer", "quote", "rechnung", "invoice");
  // Felder dürfen unter `angebot:` oder auf oberster Ebene stehen
  const field = (...keys: string[]) => pick(quote, ...keys) ?? pick(root, ...keys);

  // ── Absender (nur Information) ──
  const a = pick(root, "absender", "sender", "von");
  const sender = isObj(a)
    ? { name: text(a, "name", "firma"), street: text(a, "strasse", "straße", "adresse"), city: text(a, "ort", "stadt"), phone: text(a, "telefon", "tel"), email: text(a, "email", "mail") }
    : null;

  // ── Kunde ──
  const k = pick(root, "kunde", "customer", "empfaenger") ?? pick(quote, "kunde", "customer");
  const address = pick(k, "adresse", "anschrift");
  const split = Array.isArray(address) || (typeof address === "string" && address.includes("\n")) ? splitAddress(address) : null;
  const customer: YamlCustomer = {
    shortCode: text(k, "kuerzel", "code", "shortcode").toUpperCase(),
    name: text(k, "name", "firma", "firmenname", "unternehmen", "organisation"),
    contact: text(k, "ansprechpartner", "kontakt", "ansprechperson", "zu_haenden", "z_hd"),
    street: text(k, "strasse", "straße") || split?.street || (split ? "" : text(k, "adresse", "anschrift")),
    zip: text(k, "plz", "postleitzahl") || split?.zip || "",
    city: text(k, "ort", "stadt") || split?.city || "",
    countryCode: (text(k, "land", "laendercode", "country") || "DE").slice(0, 2).toUpperCase(),
    email: text(k, "email", "e_mail", "mail"),
    phone: text(k, "telefon", "tel", "phone"),
    vatId: text(k, "ust_id", "ustid", "ust_idnr", "vat_id"),
  };
  // ── Format 3: Dokumentart und Bezug ──
  const artRaw = norm(text(root, "art", "dokument", "dokumentart"));
  if (artRaw && !["angebot", "offer", "quote", "rechnung", "invoice"].includes(artRaw)) throw new QuoteYamlError(`art „${text(root, "art")}“ ist unbekannt (angebot, rechnung).`);
  const kind: YamlQuote["kind"] = artRaw === "rechnung" || artRaw === "invoice" ? "INVOICE" : "QUOTE";
  const bezug = pick(root, "bezug", "reference");
  const quoteRef = kind === "INVOICE" ? (isObj(bezug) ? text(bezug, "angebot", "nummer", "quote") : str(bezug)) : "";
  if (!customer.shortCode && !customer.name && !quoteRef) throw new QuoteYamlError("Kunde fehlt: bitte kunde.kuerzel oder kunde.name angeben.");

  const yNumber = text(quote, "nummer", "number");
  if (yNumber) info.push(`Die Nummer aus dem YAML (${yNumber}) wird nicht übernommen – die App vergibt beim Abschließen die nächste fortlaufende Nummer.`);

  // ── Sätze ──
  const rates: Rates = { ...o.rates };
  const yRates = pick(root, "saetze", "sätze", "stundensaetze", "rates") ?? pick(quote, "saetze", "sätze");
  if (isObj(yRates))
    for (const [key, v] of Object.entries(yRates)) {
      const n = toNumber(v);
      if (n !== null) rates[norm(key)] = n;
    }
  const used = new Map<string, number>();
  const rateOf = (key: string): number | null => {
    const n = toNumber(key);
    if (n !== null) return n;
    const r = rates[norm(key)];
    if (r === undefined) {
      warnings.push(`Satz „${key}“ ist unbekannt – Preis 0,00 €. In den Einstellungen hinterlegen oder unter saetze angeben.`);
      return null;
    }
    used.set(norm(key), r);
    return r;
  };

  // ── Teile & Abschnitte ──
  const items: YamlQuote["items"] = [];
  const parts: QuotePart[] = [];
  let rawParts = field("teile", "parts");
  const looseSections = field("abschnitte", "sections");
  const loosePositions = field("positionen", "leistungen", "items");
  if (!Array.isArray(rawParts) && Array.isArray(looseSections)) rawParts = [{ abschnitte: looseSections }];
  if (Array.isArray(rawParts) && Array.isArray(loosePositions)) throw new QuoteYamlError("Bitte entweder positionen (einfach) oder teile bzw. abschnitte (gegliedert) angeben, nicht beides.");
  if (kind === "INVOICE" && Array.isArray(rawParts)) throw new QuoteYamlError("Rechnungen bestehen aus positionen (mit abschnitt, wenn sie sich auf ein Angebot beziehen), nicht aus teile oder abschnitte.");
  if (Array.isArray(loosePositions)) {
    loosePositions.forEach((pos, i) => {
      const it = simplePosition(pos, i);
      if (it) items.push(it);
    });
    rawParts = [];
  }
  if (!Array.isArray(rawParts) || (rawParts.length === 0 && !Array.isArray(loosePositions)))
    throw new QuoteYamlError("Keine Positionen gefunden: bitte positionen (einfach) oder teile bzw. abschnitte angeben.");

  /** Format 3, einfache Liste: { leistung, stunden | tage | menge, satz | preis | pauschale, einheit, beschreibung, richtwert, abschnitt } */
  function simplePosition(pos: unknown, i: number): YamlQuote["items"][number] | null {
    const n = i + 1;
    if (typeof pos === "string") {
      warnings.push(`Position ${n} „${pos}“ ohne Menge und Preis – bitte im Entwurf ergänzen.`);
      return { articleNumber: "", title: pos.trim(), description: "", quantity: "1", unitCode: "C62", unitPrice: "", discountPercent: "", section: "", estimate: false, quantityMax: "" };
    }
    let title = "";
    let qty: { min: number; max: number | null } | null = null;
    let unit: string | null = null;
    let price: number | null = null;
    let rateKey = "";
    let desc: string[] = [];
    let section = "";
    let estimate = false;
    if (Array.isArray(pos)) {
      const q = pos.length > 1 ? parseQuantity(pos.at(-1)) : null;
      title = (q ? pos.slice(0, -1) : pos).map(str).filter(Boolean).join(", ");
      qty = q;
      unit = "HUR";
    } else if (isObj(pos)) {
      for (const k of Object.keys(pos))
        if (!POSITION_KEYS.has(norm(k))) warnings.push(`Position ${n}: Schlüssel „${k}“ ist unbekannt und wird ignoriert.`);
      title = text(pos, "leistung", "titel", "title", "bezeichnung", "text");
      desc = list(pick(pos, "beschreibung", "details", "unterpunkte", "description"));
      section = text(pos, "abschnitt", "section").toUpperCase();
      estimate = pick(pos, "richtwert", "unverbindlich") === true;
      const flat = toNumber(pick(pos, "pauschale", "festpreis"));
      if (flat !== null) {
        qty = { min: 1, max: null };
        unit = "LS";
        price = flat;
      } else {
        const h = pick(pos, "stunden", "std");
        const d = pick(pos, "tage");
        qty = parseQuantity(h ?? d ?? pick(pos, "menge", "anzahl", "quantity"));
        const u = text(pos, "einheit", "unit");
        unit = u ? unitCode(u) : h !== undefined ? "HUR" : d !== undefined ? "DAY" : null;
        if (u && !unit) warnings.push(`Position ${n}: Einheit „${u}“ unbekannt – Stück angenommen.`);
        price = toNumber(pick(pos, "preis", "einzelpreis", "betrag", "price"));
        rateKey = text(pos, "satz", "stundensatz", "rate");
      }
    } else return null;
    if (!title && !section) {
      warnings.push(`Position ${n} ohne Text übersprungen.`);
      return null;
    }
    if (!qty) {
      warnings.push(`„${title || section}“ ohne Menge – 1 angenommen.`);
      qty = { min: 1, max: null };
    }
    const range = qty.max !== null && qty.max > qty.min;
    if (range && kind === "INVOICE") {
      errors.push(`Position ${n}: Rechnungen enthalten keine Spannen (${qty.min}–${qty.max}). Bitte die tatsächliche Menge angeben.`);
      return null;
    }
    if (estimate && kind === "INVOICE") {
      warnings.push(`Position ${n}: richtwert gibt es nur im Angebot, die Position zählt normal.`);
      estimate = false;
    }
    // Preis: angegeben > Satz > (Rechnung mit abschnitt: Satz aus dem Angebot, löst der Import) > Standardsatz
    if (price === null && rateKey) price = rateOf(rateKey);
    if (price === null && !section) price = unit === "DAY" ? rateOf("tagessatz") : unit === "HUR" ? rateOf("stundensatz") : null;
    if (price === null && !section && unit !== "HUR" && unit !== "DAY") warnings.push(`„${title}“ ohne Preis – bitte im Entwurf ergänzen.`);
    return {
      articleNumber: "",
      title,
      description: desc.join("\n"),
      quantity: de(qty.min),
      unitCode: unit ?? "C62",
      unitPrice: price === null ? "" : money(price),
      discountPercent: "",
      section,
      estimate: estimate || range,
      quantityMax: range ? de(qty.max!) : "",
    };
  }

  const usedKeys = new Set<string>();
  rawParts.forEach((p, pi) => {
    const partKey = text(p, "kennung", "teil", "key", "id") || (rawParts.length > 1 ? String.fromCharCode(65 + pi) : "");
    const part: QuotePart = {
      key: partKey,
      title: text(p, "titel", "title", "name"),
      summary: text(p, "kurz", "kurzbeschreibung", "untertitel", "summary"),
      period: text(p, "zeitraum", "zeit", "termin"),
      description: text(p, "beschreibung", "description", "text"),
      sections: [],
    };
    const rawSections = pick(p, "abschnitte", "sections", "module");
    (Array.isArray(rawSections) ? rawSections : []).forEach((sRaw, si) => {
      let key = text(sRaw, "kennung", "key", "id", "nr") || `${partKey || "A"}${si + 1}`;
      if (usedKeys.has(key)) {
        warnings.push(`Kennung ${key} kommt doppelt vor – umbenannt in ${key}-${si + 1}.`);
        key = `${key}-${si + 1}`;
      }
      usedKeys.add(key);
      // ── Abschnittsfelder (Format 2: preis, verbindlichkeit, takt; alte Schlüssel art, option, richtwert laufen weiter) ──
      for (const k of Object.keys(isObj(sRaw) ? sRaw : {})) if (!SECTION_KEYS.has(norm(k))) warnings.push(`Abschnitt ${key}: Schlüssel „${k}“ ist unbekannt und wird ignoriert.`);
      const art = text(sRaw, "art", "typ", "abrechnung", "type");
      const priceRaw = pick(sRaw, "preis", "preisart");
      const priceText = typeof priceRaw === "string" && toNumber(priceRaw) === null ? priceRaw : "";
      const commitText = text(sRaw, "verbindlichkeit");
      const cycleText = text(sRaw, "takt");
      const intervalText = text(sRaw, "intervall");
      const secErr = (msg: string) => errors.push(`Abschnitt ${key}: ${msg}`);

      let priceKind: "" | "aufwand" | "pauschale" = "";
      if (priceText) {
        const n = norm(priceText);
        if (n === "aufwand") priceKind = "aufwand";
        else if (n === "pauschale" || n === "pauschal") priceKind = "pauschale";
        else secErr(`preis „${priceText}“ ist unbekannt (aufwand, pauschale).`);
      }
      let commitment: "fest" | "richtwert" | "option" | "" = "";
      if (commitText) {
        const n = norm(commitText);
        if (n === "fest" || n === "richtwert" || n === "option") commitment = n;
        else secErr(`verbindlichkeit „${commitText}“ ist unbekannt (fest, richtwert, option).`);
      }
      let cycle: "" | "MONTH" | "YEAR" = "";
      if (cycleText && norm(cycleText) !== "einmalig") {
        const n = norm(cycleText);
        if (n === "monatlich") cycle = "MONTH";
        else if (n === "jaehrlich") cycle = "YEAR";
        else secErr(`takt „${cycleText}“ ist unbekannt (einmalig, monatlich, jaehrlich).`);
      }
      let invoiceInterval: "" | "MONTH" | "QUARTER" | "YEAR" = "";
      if (intervalText) {
        const n = norm(intervalText);
        if (["monat", "monatlich"].includes(n)) invoiceInterval = "MONTH";
        else if (["quartal", "quartalsweise"].includes(n)) invoiceInterval = "QUARTER";
        else if (["jahr", "jaehrlich"].includes(n)) invoiceInterval = "YEAR";
        else secErr(`intervall „${intervalText}“ ist unbekannt (monat, quartal, jahr).`);
      }
      const legacyEstimate = norm(art) === "richtwert" || pick(sRaw, "richtwert", "unverbindlich") === true;
      const option = commitment === "option" || pick(sRaw, "option") === true;
      const estimate = commitment === "richtwert" || legacyEstimate;
      const condition = text(sRaw, "festlegung");
      if (condition && !estimate && !option) secErr("festlegung gibt es nur bei verbindlichkeit richtwert oder option.");

      // Betrag: 2000 oder [von, bis]
      const amountRaw = pick(sRaw, "betrag", "pauschale", "pauschalpreis", "festpreis", typeof priceRaw === "number" || toNumber(priceRaw) !== null ? "preis" : "preis_");
      let flatPrice: number | null = null;
      let flatMax: number | null = null;
      if (Array.isArray(amountRaw)) {
        const nums = amountRaw.map(toNumber);
        if (nums.length === 2 && nums.every((n) => n !== null) && (nums[1] as number) >= (nums[0] as number)) {
          flatPrice = nums[0];
          flatMax = (nums[1] as number) > (nums[0] as number) ? nums[1] : null;
        } else secErr("betrag als Spanne braucht zwei Zahlen [von, bis], die zweite nicht kleiner als die erste.");
      } else flatPrice = toNumber(amountRaw);
      if (flatMax !== null && commitment === "fest") secErr("Eine Betragsspanne ist nur bei verbindlichkeit richtwert erlaubt.");
      const rangeEstimate = flatMax !== null && commitment !== "option";

      const kind: Kind =
        priceKind === "pauschale"
          ? "flat"
          : priceKind === "aufwand"
            ? kindOf(text(sRaw, "einheit")) === "days" ? "days" : "hours"
            : (kindOf(art) ?? kindOf(text(sRaw, "abrechnungsart", "einheit")) ?? (flatPrice !== null ? "flat" : "hours"));
      if (art && !priceKind && !kindOf(art) && !legacyEstimate) warnings.push(`Abschnitt ${key}: art „${art}“ unbekannt – als Stunden behandelt (stunden, tage, pauschale, richtwert).`);
      if (art) info.push(`Abschnitt ${key}: art „${art}“ ist das alte Format, neu: preis, verbindlichkeit, takt.`);
      if (cycle && kind !== "flat") secErr("takt monatlich oder jaehrlich gibt es nur bei preis pauschale.");
      if (pick(sRaw, "nur_leistung") === true && flatPrice === null) {
        secErr("Leistungen ohne eigenen Preis (nur_leistung) gibt es nicht mehr. Fasse sie mit dem Abschnitt zusammen, der den Preis trägt, als zwei Leistungsblöcke (block, punkte).");
        return;
      }
      const sectionRate = text(sRaw, "satz", "stundensatz", "rate");
      const section: QuoteSection = {
        ...newSection(key),
        title: text(sRaw, "titel", "title", "name"),
        period: text(sRaw, "zeitraum", "zeit", "termin", "datum", "wann", "meta"),
        description: text(sRaw, "beschreibung", "description", "text", "ziel"),
        result: text(sRaw, "ergebnis", "ergebnisse", "result", "lieferung"),
        notes: list(pick(sRaw, "hinweise", "hinweis", "notes")),
        billing: text(sRaw, "rechnung", "abrechnung_info", "rechnungsstellung", "billing"),
        estimate: estimate || rangeEstimate,
        mode: kind,
        option,
        cycle,
        invoiceInterval,
        inAdvance: pick(sRaw, "im_voraus") === true,
        condition,
        sumLabel: text(sRaw, "summe_label"),
        costTitle: text(sRaw, "kosten_titel"),
        amountMax: flatMax,
      };
      part.sections.push(section);
      // Positionen von Optionen und wiederkehrenden Beträgen zählen nicht zur Angebotssumme (wie Richtwerte)
      const excluded = option || !!cycle;
      const sectionEstimate = section.estimate || excluded;
      const track = (min: number, max: number | null, itemEstimate: boolean) => {
        const hi = max ?? min;
        if (option) summary.options.push({ key, title: section.title || key, amount: min, cycle });
        else if (cycle) summary.recurring.push({ key, title: section.title || key, amount: min, cycle });
        else if (itemEstimate) {
          summary.estMin += min;
          summary.estMax += hi;
        } else summary.fixed += min;
      };

      const positions = pick(sRaw, "positionen", "leistungen", "posten", "items", "tage", "programm");
      const list_ = Array.isArray(positions) ? positions : [];
      const hasQty = (x: unknown) => (Array.isArray(x) ? x.length > 1 && parseQuantity(x.at(-1)) !== null : isObj(x) && parseQuantity(pick(x, "menge", "stunden", "std", "tage", "anzahl", "umfang", "quantity")) !== null);

      // Pauschale ohne Betrag: nur im alten Format erlaubt (Stunden × Satz), sonst Fehler
      if (kind === "flat" && flatPrice === null && !list_.some(hasQty)) {
        secErr("pauschale ohne betrag. Jeder Preis gehört zu genau einem Abschnitt, Leistungen ohne Preis gibt es nicht.");
        return;
      }
      if (kind === "flat" && flatPrice === null) info.push(`Abschnitt ${key}: Betrag der Pauschale aus Stunden × Satz berechnet (altes Format). Neu: betrag angeben.`);

      // Pauschale mit festem Betrag: eine Position, die Leistungen als Aufzählung (Blöcke mit Zwischenüberschrift erlaubt)
      const bulletLines = (arr: unknown[]): string[] =>
        arr.flatMap((x) => {
          if (isObj(x) && pick(x, "block", "gruppe", "zwischentitel") !== undefined) {
            const head = text(x, "block", "gruppe", "zwischentitel");
            return [head ? `${head}:` : "", ...list(pick(x, "punkte", "leistungen", "positionen", "items")).map((b) => `• ${b}`)].filter(Boolean);
          }
          const t = Array.isArray(x) ? x.filter((y) => typeof y === "string").join(", ") : isObj(x) ? text(x, "leistung", "titel", "text") : str(x);
          return t ? [`• ${t}`] : [];
        });
      if (kind === "flat" && flatPrice !== null && !list_.some((x) => isObj(x) && toNumber(pick(x, "preis", "einzelpreis", "betrag")) !== null)) {
        if (list_.length === 0) warnings.push(`Abschnitt ${key} hat keine Leistungen.`);
        items.push({
          articleNumber: "",
          title: section.title || `Pauschale ${key}`,
          description: bulletLines(list_).join("\n"),
          quantity: "1",
          unitCode: cycle === "MONTH" ? "MON" : cycle === "YEAR" ? "ANN" : "LS",
          unitPrice: money(flatPrice),
          discountPercent: "",
          section: key,
          estimate: sectionEstimate,
          quantityMax: "",
        });
        track(flatPrice, flatMax, sectionEstimate);
        return;
      }
      if (list_.length === 0) {
        warnings.push(`Abschnitt ${key} hat keine Positionen.`);
        return;
      }


      for (const pos of list_) {
        let title = "";
        const desc: string[] = [];
        let qty: { min: number; max: number | null } | null = null;
        let unit: string | null = null;
        let price: number | null = null;
        let rateKey = sectionRate;
        let itemEstimate = sectionEstimate;
        let isDay = false;

        if (Array.isArray(pos)) {
          // ["Text", "Fortsetzung", …, Menge] – die Teile sind ein an Kommas getrennter Text
          const last = pos.at(-1);
          const q = pos.length > 1 ? parseQuantity(last) : null;
          title = (q ? pos.slice(0, -1) : pos).map(str).filter(Boolean).join(", ");
          qty = q;
        } else if (isObj(pos)) {
          const day = text(pos, "tag", "datum", "day");
          isDay = !!day;
          const what = text(pos, "leistung", "titel", "title", "text", "bezeichnung", "taetigkeit", "name");
          title = day ? (what ? `${day}: ${what}` : day) : what;
          desc.push(...list(pick(pos, "beschreibung", "details", "unterpunkte", "description")));
          qty = parseQuantity(pick(pos, "menge", "stunden", "std", "tage", "anzahl", "umfang", "quantity"));
          const u = text(pos, "einheit", "unit");
          unit = u ? unitCode(u) : null;
          if (u && !unit) warnings.push(`Einheit „${u}“ bei „${title}“ unbekannt – Stunden angenommen.`);
          price = toNumber(pick(pos, "preis", "einzelpreis", "betrag", "price"));
          rateKey = text(pos, "satz", "stundensatz", "rate") || rateKey;
          if (pick(pos, "richtwert", "unverbindlich") === true) itemEstimate = true;
        } else {
          title = str(pos);
        }
        if (!title) {
          warnings.push(`Abschnitt ${key}: Position ohne Text übersprungen.`);
          continue;
        }
        if (!qty) {
          warnings.push(`„${title}“ (${key}) ohne Menge – 1 angenommen.`);
          qty = { min: 1, max: null };
        }
        if (qty.max !== null && qty.max > qty.min) itemEstimate = true;

        // Pauschale ohne Betrag: Stunden × Satz; die Darstellung fasst den Abschnitt zu einem Betrag zusammen
        const itemKind: "hours" | "days" = unit === "DAY" ? "days" : unit === "HUR" ? "hours" : kind === "days" ? "days" : "hours";
        if (price === null) {
          const key_ = rateKey || (itemKind === "days" ? "tagessatz" : isDay ? "stundensatz_event" : "stundensatz_beratung");
          price = rateOf(key_);
        }
        items.push({
          articleNumber: "",
          title,
          description: desc.join("\n"),
          quantity: de(qty.min),
          unitCode: unit ?? (itemKind === "days" ? "DAY" : "HUR"),
          unitPrice: price === null ? "0,00" : money(price),
          discountPercent: "",
          section: key,
          estimate: itemEstimate,
          quantityMax: qty.max !== null && qty.max > qty.min ? de(qty.max) : "",
        });
        track(qty.min * (price ?? 0), qty.max !== null && qty.max > qty.min ? qty.max * (price ?? 0) : null, itemEstimate);
      }
    });
    parts.push(part);
  });
  if (errors.length) throw new QuoteYamlError(errors.join("\n"));
  if (items.length === 0) throw new QuoteYamlError("Keine Positionen gefunden.");
  if (kind === "INVOICE" && items.some((it) => it.section) && !quoteRef) errors.push("Positionen mit abschnitt brauchen einen bezug auf das Angebot: bezug: { angebot: Nummer }.");
  if (errors.length) throw new QuoteYamlError(errors.join("\n"));
  if (used.size) info.push(`Sätze: ${[...used].map(([key, v]) => `${key} ${v.toLocaleString("de-DE")} €`).join(" · ")}`);

  // ── Konditionen ──
  const conditionsRaw = field("konditionen", "bedingungen", "conditions");
  const conditions: string[] = [];
  if (isObj(conditionsRaw)) {
    for (const [key, v] of Object.entries(conditionsRaw)) {
      const nk = norm(key);
      if (["individuell", "individuelle", "besondere"].includes(nk)) conditions.push(...list(v));
      else if (["standard", "bausteine", "standards"].includes(nk)) {
        for (const b of list(v)) {
          const t = standardCondition(b, o);
          if (t) conditions.push(t);
          else warnings.push(`Textbaustein „${b}“ unbekannt (bekannt: ${[...(o.blocks ?? DEFAULT_CONDITION_BLOCKS).map((x) => x.key), "ust"].join(", ")}). Anlegen unter Einstellungen › Textbausteine.`);
          if (norm(b) === "ust_kleinunternehmer" && !o.smallBusiness) warnings.push("Das YAML nennt Kleinunternehmer, deine Einstellungen nicht – der Umsatzsteuer-Hinweis folgt den Einstellungen.");
        }
      } else conditions.push(`**${labelize(key)}:** ${str(v)}`);
    }
  } else conditions.push(...list(conditionsRaw));

  const costNotes = list(field("kosten_hinweise", "kostenhinweise", "hinweise_kosten", "kosten"));
  {
    // Summen im Text sind fehleranfällig: nennt ein Hinweis mit „Summe“ o. Ä. einen Betrag, den die App anders rechnet, warnen
    const known = [summary.fixed, summary.estMin, summary.estMax, summary.fixed + summary.estMin, summary.fixed + summary.estMax].map((n) => Math.round(n));
    for (const note of costNotes.filter((n) => /summe|gesamtbetrag|gesamtkosten|insgesamt/i.test(n))) {
      // Sätze („à 100 €“, „100 €/h“) sind keine Summen
      for (const m of note.matchAll(/(?<!à\s)(\d{1,3}(?:\.\d{3})+|\d{3,})(?:,\d+)?\s*€(?!\s*\/)/g)) {
        const n = Math.round(Number(m[1].replace(/\./g, "")));
        if (n >= 100 && !known.includes(n)) warnings.push(`Kostenhinweis nennt ${n.toLocaleString("de-DE")} €, die App rechnet ${summary.fixed.toLocaleString("de-DE")} € verbindlich und Richtwerte ${summary.estMin.toLocaleString("de-DE")} bis ${summary.estMax.toLocaleString("de-DE")} €. Summen besser nicht in Texte schreiben, die App erzeugt sie.`);
      }
    }
  }
  const validDays = toNumber(field("gueltig_tage", "gueltigkeit_tage", "gueltigkeit"));
  const notIncluded = list(field("nicht_enthalten", "nicht_inbegriffen", "exklusive", "not_included"));

  // ── Angebot: Zahlungsplan (Abschläge, Schlussrechnung) ──
  const paymentPlan = kind === "QUOTE" ? parsePaymentPlan(field("zahlungsplan", "abschlaege", "payment_plan"), warnings) : null;

  // ── Rechnung: Leistungszeitraum und Zahlungsziel ──
  const periodRaw = field("leistungszeitraum", "zeitraum", "leistungsdatum", "service_period");
  const servicePeriod = kind === "INVOICE" ? periodOf(periodRaw) : null;
  if (kind === "INVOICE" && periodRaw !== undefined && !servicePeriod) warnings.push(`leistungszeitraum „${str(periodRaw)}“ nicht lesbar (z. B. 2026-11 oder { von: 2026-11-01, bis: 2026-11-30 }).`);
  const dueDaysRaw = toNumber(field("zahlungsziel", "zahlungsziel_tage", "faellig_in_tagen"));

  return {
    kind,
    quoteRef,
    servicePeriod,
    dueDays: dueDaysRaw !== null && dueDaysRaw >= 0 ? Math.round(dueDaysRaw) : null,
    customer,
    subject: str(field("betreff", "subject")),
    introText: str(field("einleitung", "intro", "einleitungstext")),
    closingText: str(field("schluss", "schlusstext", "abschluss", "closing")),
    issueDate: fmtDate(field("datum", "angebotsdatum", "rechnungsdatum")),
    validUntil: fmtDate(field("gueltig_bis", "gültig_bis", "valid_until")),
    validDays: validDays !== null && validDays > 0 ? Math.round(validDays) : null,
    structure: {
      salutation: str(field("anrede", "salutation")),
      parts,
      costNotes,
      conditions,
      notIncluded,
      notIncludedIntro:
        str(field("nicht_enthalten_einleitung", "nicht_enthalten_text")) ||
        (notIncluded.length ? (o.firstPerson !== false ? "Diese Leistungen biete ich bei Bedarf gesondert an:" : "Diese Leistungen bieten wir bei Bedarf gesondert an:") : ""),
      paymentPlan,
    },
    items,
    sender,
    summary,
    warnings,
    info,
  };
}

const POSITION_KEYS = new Set(
  ["leistung", "titel", "title", "bezeichnung", "text", "beschreibung", "details", "unterpunkte", "description", "abschnitt", "section", "richtwert", "unverbindlich", "pauschale",
   "festpreis", "stunden", "std", "tage", "menge", "anzahl", "quantity", "einheit", "unit", "preis", "einzelpreis", "betrag", "price", "satz", "stundensatz", "rate"].map(norm),
);

/** „2026-11“, „11/2026“, „11.2026“ → ganzer Monat; ein Datum → dieser Tag; { von, bis } → Zeitraum */
function periodOf(v: unknown): { start: string; end: string } | null {
  if (v === undefined || v === null) return null;
  if (isObj(v)) {
    const start = fmtDate(pick(v, "von", "start", "ab"));
    const end = fmtDate(pick(v, "bis", "ende", "end"));
    return start ? { start, end: end || start } : null;
  }
  const s = str(v);
  const iso = s.match(/^(\d{4})-(\d{1,2})$/);
  const dm = s.match(/^(\d{1,2})[./](\d{4})$/);
  const ym = iso ? [Number(iso[1]), Number(iso[2])] : dm ? [Number(dm[2]), Number(dm[1])] : null;
  if (ym && ym[1] >= 1 && ym[1] <= 12) {
    const mm = String(ym[1]).padStart(2, "0");
    const last = new Date(Date.UTC(ym[0], ym[1], 0)).getUTCDate();
    return { start: `${ym[0]}-${mm}-01`, end: `${ym[0]}-${mm}-${last}` };
  }
  const d = fmtDate(s);
  return d ? { start: d, end: d } : null;
}

/** zahlungsziel_tage → „Zahlungsziel tage“ → lesbarer Schlüssel für Konditionen */
function labelize(key: string) {
  const s = key.replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
