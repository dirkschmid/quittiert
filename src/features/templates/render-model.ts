import { fillPlaceholders, type PlaceholderValues } from "@/features/conditions/blocks";
import type { BuyerSnapshot, DocumentType } from "@/features/documents/types";
import { planLines } from "@/features/documents/payment-plan";
import { allSections, type DocumentStructure } from "@/features/documents/structure";
import { ZERO_RATE_CATEGORIES } from "@/features/documents/types";
import type { CompanySettingsData } from "@/features/settings/queries";
import { calculate, type CalcResult, type TaxCategory } from "@/lib/calc";
import { docDate, docMoney, docNumber, docPercent, docTexts, docUnit, type DocLang } from "@/lib/doc-i18n";
import { editorialFooter, resolveFooterColumns, type EditorialFooter } from "./footer";
import { firstContentTopMm, LEISTE } from "./layouts";
import type { TemplateLayout } from "./types";
import { create as createQr } from "qrcode";
import { buildProposal, type ProposalModel } from "./proposal-model";
import type { TemplateConfig } from "./types";
import { templateText } from "./default-texts";

/**
 * Render-Modell: alles, was auf dem Blatt steht – fertig formatiert.
 * HTML-Vorschau (document-preview.tsx) und PDF (pdf-document.tsx) zeichnen ausschließlich hieraus,
 * damit Vorschau und PDF inhaltlich nie auseinanderlaufen.
 */

export type RenderItem = {
  articleNumber: string;
  title: string;
  description: string;
  quantity: number;
  unitCode: string;
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
  taxCategory: TaxCategory;
  /** Kennung des Abschnitts in der Gliederung */
  section?: string;
  /** unverbindlicher Richtwert (zählt nicht zur Summe) */
  estimate?: boolean;
  /** Obergrenze einer Mengenspanne */
  quantityMax?: number | null;
};

export type RenderInput = {
  kind: DocumentType;
  /** Steuerstatus des Dokuments (Snapshot bei festgeschriebenen); undefined = aktuelle Firmeneinstellung */
  smallBusiness?: boolean;
  /** Bei Stornorechnungen: die stornierte Rechnung */
  reference?: { number: string; issueDate: string } | null;
  number: string | null;
  isDraft: boolean;
  issueDate: string;
  serviceDateStart: string;
  serviceDateEnd: string;
  dueDate: string;
  validUntil: string;
  buyer: BuyerSnapshot;
  items: RenderItem[];
  /** null = Text aus der Vorlage */
  introText: string | null;
  closingText: string | null;
  leitwegId: string;
  purchaseOrderReference: string;
  taxExemptionReason: string;
  /** Gliederung mehrteiliger Angebote */
  structure?: DocumentStructure | null;
  /** Betreff (im Leistungsangebot als Überschrift) */
  subject?: string;
  /** Dokumentsprache, Standard Deutsch */
  language?: DocLang;
};

/**
 * Ab dieser Länge einer Beschreibung (Zeichen) steht sie im PDF nicht mehr in der Zeile, sondern als eigener Text
 * darunter: Zeilen mit Spalten nebeneinander teilt react-pdf nicht sauber über Seiten (Text überlappt und läuft über
 * den Rand), ein einfacher Text bricht dagegen zuverlässig um. Kürzere Positionen bleiben beisammen.
 */
export const PDF_LONG_TEXT_CHARS = 1200;

export type Column = { key: "pos" | "art" | "title" | "qty" | "unit" | "price" | "disc" | "tax" | "total"; label: string; width: number; align: "left" | "right" };

export type RenderItemRow = {
  kind: "item";
  /** Index der Position im Dokument (Verknüpfung Editor ↔ Vorschau) */
  source: number;
  cells: Record<Column["key"], string>;
  title: string;
  description: string | null;
  /** unverbindlicher Richtwert */
  estimate: boolean;
};
/** Überschrift eines Teils (A, B, C) */
export type RenderPartRow = { kind: "part"; label: string; title: string; description: string | null };
/** Überschrift eines Abschnitts (A1, A2 …) */
export type RenderSectionRow = { kind: "section"; label: string; title: string; period: string | null; description: string | null; estimate: boolean };
/** Abschluss eines Abschnitts: Ergebnis, Hinweise, Abrechnung, Zwischensumme */
export type RenderSectionEndRow = {
  kind: "sectionEnd";
  result: string | null;
  notes: string[];
  billing: string | null;
  /** z. B. ["Summe A1", "1.200,00 €"] oder ["Richtwert A2", "4.250 – 5.950 €"] */
  subtotal: [string, string] | null;
  estimate: boolean;
};
export type RenderRow = RenderItemRow | RenderPartRow | RenderSectionRow | RenderSectionEndRow;

export type RenderModel = {
  isInvoice: boolean;
  isDraft: boolean;
  title: string;
  number: string;
  info: [string, string][];
  /** Seitenaufbau der Vorlage */
  layout: TemplateLayout;
  /** Dokumentsprache – feste Beschriftungen, Zahlen- und Datumsformat */
  language: DocLang;
  /** Inhaltsbeginn auf Seite 1 in mm (hängt vom Layout und der Zahl der Angaben ab) */
  firstTopMm: number;
  /** „Rechnung Nr. EM-R-…“ bzw. „Angebot EM-A-…“ – Titelzeile des Kopfbands */
  titleLine: string;
  /** SEPA-GiroCode als Modul-Matrix (nur Leiste, Rechnungen mit IBAN und Betrag; steht neben der Summe) */
  giroCode: boolean[][] | null;
  senderLine: string;
  buyerLines: string[];
  salutation: string;
  /** Betreff über der Anrede (einfache Dokumente; mehrteilige Angebote zeigen ihn auf dem Deckblatt) */
  subject: string | null;
  intro: string | null;
  closing: string | null;
  columns: Column[];
  rows: RenderRow[];
  totals: { label: string; value: string; muted?: boolean }[];
  grossLabel: string;
  grossValue: string;
  /** Summe der unverbindlichen Richtwerte (nicht in der Angebotssumme) */
  estimate: { label: string; value: string } | null;
  notes: string[];
  /** Listen nach den Summen: Kostenhinweise, Konditionen, „nicht enthalten“ */
  extras: { key: "costNotes" | "conditions" | "notIncluded" | "paymentPlan"; title: string; items: string[] }[];
  footer: string[];
  /** Fußzeile im Stil „Editorial“ (Vorlage footerStyle = EDITORIAL), sonst null */
  editorialFooter: EditorialFooter | null;
  footerReserveMm: number;
  signature: string;
  /** „Viele Grüße“ bei Du-Anrede („Lieber …“, „Hallo …“), sonst „Mit freundlichen Grüßen“ */
  signoff: string;
  /** Mehrteiliges Angebot: eigenes Layout (Übersicht, Teile, Kostenübersicht, Anmerkungen) statt Positionstabelle */
  proposal: ProposalModel | null;
  calc: CalcResult;
};

/** Luft zwischen Inhalt und Fußzeile */
const FOOTER_AIR_MM = 4;

const r2 = (v: number) => Math.round(v * 100) / 100;

const COUNTRY_NAMES: Record<DocLang, Record<string, string>> = {
  DE: { AT: "Österreich", CH: "Schweiz", FR: "Frankreich", NL: "Niederlande", BE: "Belgien", IT: "Italien", ES: "Spanien", PL: "Polen", DK: "Dänemark", LU: "Luxemburg", IE: "Irland", SE: "Schweden", FI: "Finnland", CZ: "Tschechien", PT: "Portugal", GB: "Vereinigtes Königreich", US: "USA" },
  EN: { DE: "Germany", AT: "Austria", CH: "Switzerland", FR: "France", NL: "Netherlands", BE: "Belgium", IT: "Italy", ES: "Spain", PL: "Poland", DK: "Denmark", LU: "Luxembourg", IE: "Ireland", SE: "Sweden", FI: "Finland", CZ: "Czech Republic", PT: "Portugal", GB: "United Kingdom", US: "USA" },
};

export function servicePeriodLabel(start: string, end: string, lang: DocLang = "DE"): string {
  if (!start) return "";
  if (!end || end === start) return docDate(lang, start);
  const s = docDate(lang, start);
  const e = docDate(lang, end);
  // Gleiches Jahr: nur am Ende („02.11. – 06.11.2026“ bzw. „02/11 – 06/11/2026“)
  return s.slice(-4) === e.slice(-4) ? `${s.slice(0, lang === "EN" ? 5 : 6)} – ${e}` : `${s} – ${e}`;
}

export function salutationFor(contact: string, lang: DocLang): string {
  const T = docTexts(lang);
  const m = contact.match(/(Frau|Herr|Ms\.?|Mrs\.?|Mr\.?)\s+(?:Dr\.\s+)?(.+)$/);
  if (m) {
    const parts = m[2].trim().split(/\s+/);
    const last = parts[parts.length - 1];
    const title = /Dr\./.test(contact) ? "Dr. " : "";
    return T.dear(/^(Frau|Ms|Mrs)/.test(m[1]) ? "f" : "m", title, last);
  }
  return T.salutation;
}

export function buildRenderModel(t: TemplateConfig, c: CompanySettingsData | null, doc: RenderInput): RenderModel {
  const isCancellation = doc.kind === "CANCELLATION";
  const isInvoice = doc.kind !== "QUOTE";
  const smallBusiness = doc.smallBusiness ?? !!c?.isSmallBusiness;
  const calc = calculate(doc.items, { smallBusiness });
  const lang: DocLang = doc.language ?? "DE";
  const T = docTexts(lang);
  const formatCurrency = (v: number) => docMoney(lang, v);
  const formatDate = (iso: string) => docDate(lang, iso);
  const pct = (v: number) => docPercent(lang, v);
  const qty = (v: number) => docNumber(lang, v);
  /** Spannen kompakt in ganzen Euro: „4.250 – 5.950 €“ */
  const euros = (v: number) => `${docNumber(lang, Math.round(v), 0)} €`;
  const range = (min: number, max: number) => (Math.round(min) === Math.round(max) ? `ca. ${euros(min)}` : `${docNumber(lang, Math.round(min), 0)} – ${euros(max)}`);
  const number = doc.number ?? T.draft;

  const info: [string, string][] = [
    [isCancellation ? T.cancellationNo : isInvoice ? T.invoiceNo : T.quoteNo, number],
    [isCancellation ? T.date : isInvoice ? T.invoiceDate : T.date, doc.issueDate ? formatDate(doc.issueDate) : "–"],
  ];
  if (isCancellation && doc.reference) info.push([T.forInvoice, `${doc.reference.number} ${lang === "EN" ? "of" : "vom"} ${formatDate(doc.reference.issueDate)}`]);
  if (t.infoShowCustomerNumber && doc.buyer.customerNumber) info.push([T.customerNo, doc.buyer.customerNumber]);
  // § 14a UStG: Bei Reverse Charge gehört die USt-IdNr. des Leistungsempfängers auf die Rechnung
  if (doc.buyer.vatId.trim()) info.push([lang === "EN" ? "Customer VAT ID" : "USt-IdNr. Kunde", doc.buyer.vatId.trim()]);
  if (t.infoShowServiceDate && isInvoice)
    info.push([T.serviceDate, servicePeriodLabel(doc.serviceDateStart, doc.serviceDateEnd, lang) || T.serviceDateIsInvoiceDate]);
  if (doc.purchaseOrderReference) info.push([T.yourOrder, doc.purchaseOrderReference]);
  if (isInvoice && doc.leitwegId) info.push([T.leitwegId, doc.leitwegId]);
  if (t.infoShowDueDate && !isCancellation) {
    const d = isInvoice ? doc.dueDate : doc.validUntil;
    if (d) info.push([isInvoice ? T.dueDate : T.validUntil, formatDate(d)]);
  }
  if (t.infoShowContact && c?.ownerName) info.push([T.contact, c.ownerName]);

  const showTax = t.showTaxRate && !smallBusiness;
  // Platzhalter der Textbausteine ({zahlungsziel} …) in den Listen unter der Summe füllen
  const termDays =
    isInvoice && doc.issueDate && doc.dueDate
      ? Math.round((Date.parse(doc.dueDate) - Date.parse(doc.issueDate)) / 86_400_000)
      : (c?.paymentTermDays ?? 14);
  const placeholders: PlaceholderValues = {
    zahlungsziel: String(termDays),
    // in der Sprache des Dokuments: „95,00 €“ bzw. „€95.00“, „21.12.2026“ bzw. „21/12/2026“
    stundensatz: c ? docMoney(lang, c.defaultHourlyRate) : "",
    tagessatz: c ? docMoney(lang, c.rateDaily ?? c.defaultHourlyRate * 8) : "",
    gueltig_bis: doc.validUntil ? docDate(lang, doc.validUntil) : "",
  };
  const fill = (lines: string[]) => lines.map((l) => fillPlaceholders(l, placeholders));
  const structure = doc.structure
    ? { ...doc.structure, conditions: fill(doc.structure.conditions), costNotes: fill(doc.structure.costNotes), notIncluded: fill(doc.structure.notIncluded) }
    : null;
  const sections = allSections(structure);
  const structured = sections.length > 0;
  const columns = (
    [
      t.showPositionNumber && { key: "pos", label: T.pos, width: structured ? 12 : 8, align: "left" },
      t.showArticleNumber && { key: "art", label: T.articleNo, width: 16, align: "left" },
      { key: "title", label: T.description, width: 0, align: "left" },
      { key: "qty", label: T.quantity, width: lang === "EN" ? 15 : 12, align: "right" },
      t.showUnit && { key: "unit", label: T.unit, width: 14, align: "left" },
      t.showUnitPrice && { key: "price", label: T.unitPrice, width: 21, align: "right" },
      t.showDiscount && { key: "disc", label: T.discount, width: 12, align: "right" },
      showTax && { key: "tax", label: T.vat, width: 10, align: "right" },
      { key: "total", label: T.total, width: 22, align: "right" },
    ] as (Column | false)[]
  ).filter(Boolean) as Column[];

  /** Richtwert-Spanne einer Position (netto): Menge bis Obergrenze */
  const estimateSpan = (i: number) => {
    const it = doc.items[i];
    const line = calc.lines[i];
    const max = it.quantityMax && it.quantityMax > it.quantity ? r2(it.quantityMax * it.unitPrice * (1 - (it.discountPercent || 0) / 100)) : line.net;
    return [line.net, max] as const;
  };

  const itemRow = (i: number, pos: string): RenderItemRow => {
    const it = doc.items[i];
    const line = calc.lines[i];
    const span = it.estimate ? estimateSpan(i) : null;
    return {
      kind: "item",
      source: i,
      title: it.title || "—",
      description: t.showItemDescription && it.description ? it.description : null,
      estimate: !!it.estimate,
      cells: {
        pos,
        art: it.articleNumber,
        title: it.title,
        qty: it.quantityMax && it.quantityMax > it.quantity ? `${qty(it.quantity)}–${qty(it.quantityMax)}` : qty(it.quantity),
        unit: docUnit(lang, it.unitCode),
        price: formatCurrency(it.unitPrice),
        disc: it.discountPercent ? pct(it.discountPercent) : "–",
        tax: pct(line.taxRate),
        // Mit Rabattspalte: rabattierter Betrag je Zeile. Ohne: Betrag vor Rabatt + Rabatt als Summenzeile.
        // So ergibt sich die Summe immer sichtbar aus den Zeilen. Richtwerte: Spanne in ganzen Euro.
        total: span ? range(span[0], span[1]) : formatCurrency(t.showDiscount ? line.net : line.gross),
      },
    };
  };

  const rows: RenderRow[] = [];
  const known = new Set(sections.map((s) => s.section.key));
  // Positionen ohne (bekannten) Abschnitt stehen vor der Gliederung, fortlaufend nummeriert
  doc.items.forEach((it, i) => {
    if (!it.section || !known.has(it.section)) rows.push(itemRow(i, String(rows.length + 1)));
  });
  let estimateMin = 0;
  let estimateMax = 0;
  for (const part of structure?.parts ?? []) {
    if (part.key || part.title.trim()) rows.push({ kind: "part", label: part.key, title: part.title, description: part.description.trim() || null });
    for (const sec of part.sections) {
      rows.push({ kind: "section", label: sec.key, title: sec.title, period: sec.period.trim() || null, description: sec.description.trim() || null, estimate: sec.estimate });
      let n = 0;
      let net = 0;
      let min = 0;
      let max = 0;
      let binding = 0;
      let estimates = 0;
      doc.items.forEach((it, i) => {
        if (it.section !== sec.key) return;
        rows.push(itemRow(i, `${sec.key}.${++n}`));
        if (it.estimate) {
          const [a, b] = estimateSpan(i);
          min += a;
          max += b;
          estimates++;
        } else {
          net += calc.lines[i].net;
          binding++;
        }
      });
      estimateMin += min;
      estimateMax += max;
      const subtotal: [string, string] | null =
        binding > 0 ? [`${T.sectionSum} ${sec.key}`, formatCurrency(r2(net))] : estimates > 0 ? [`${T.sectionEstimate} ${sec.key}`, range(min, max)] : null;
      const notes = sec.notes.map((x) => x.trim()).filter(Boolean);
      if (subtotal || sec.result.trim() || notes.length || sec.billing.trim())
        rows.push({
          kind: "sectionEnd",
          result: sec.result.trim() || null,
          notes,
          billing: sec.billing.trim() || null,
          subtotal,
          estimate: binding === 0 && estimates > 0,
        });
    }
  }
  // Richtwerte ohne Abschnitt
  doc.items.forEach((it, i) => {
    if (it.estimate && (!it.section || !known.has(it.section))) {
      const [a, b] = estimateSpan(i);
      estimateMin += a;
      estimateMax += b;
    }
  });
  const hasEstimates = doc.items.some((it) => it.estimate);

  const totals: RenderModel["totals"] = [];
  if (calc.discountTotal > 0 && !t.showDiscount) {
    totals.push({ label: T.subtotal, value: formatCurrency(calc.subtotal) });
    totals.push({ label: T.lessDiscount, value: `−${formatCurrency(calc.discountTotal)}`, muted: true });
  }
  totals.push({ label: T.netTotal, value: formatCurrency(calc.net) });
  for (const tx of calc.taxes) {
    if (tx.rate > 0) totals.push({ label: T.plusVat(pct(tx.rate), formatCurrency(tx.base)), value: formatCurrency(tx.tax), muted: true });
  }

  // Pflichthinweise: Reverse Charge (§ 14a UStG) auch bei Kleinunternehmern, § 19 nur für die übrigen Positionen
  const notes: string[] = [];
  const zeroCats = new Set(calc.lines.filter((l) => l.taxRate === 0 && !l.estimate).map((l) => l.taxCategory));
  if (smallBusiness) {
    if (calc.lines.length === 0 || calc.lines.some((l) => l.taxCategory !== "AE")) notes.push(T.smallBusiness);
    if (zeroCats.has("AE")) notes.push(T.reverseCharge);
  } else {
    for (const cat of zeroCats) {
      if (cat === "E" && doc.taxExemptionReason) notes.push(doc.taxExemptionReason);
      else if (cat === "AE") notes.push(T.reverseCharge);
      else if (cat !== "E" && cat !== "S") notes.push(ZERO_RATE_CATEGORIES.find((z) => z.value === cat)?.note ?? "");
    }
    if (zeroCats.has("E") && !doc.taxExemptionReason) notes.push(T.taxFree);
  }

  const footer = resolveFooterColumns(t, c, lang);
  const footerLines = Math.max(1, ...footer.map((col) => col.split("\n").length));
  const editorial = t.layout === "CLASSIC" && t.footerStyle === "EDITORIAL" ? editorialFooter(t, c, lang) : null;
  // Englische Dokumente: englische Fassung der Vorlage, sonst der eingebaute Text (Ich- oder Wir-Form nach Rechtsform),
  // solange im Dokument kein eigener Text steht
  const defaultIntro = templateText(t, "intro", isInvoice, lang, c?.legalForm);
  const defaultClosing = templateText(t, "closing", isInvoice, lang, c?.legalForm);
  const closingText = doc.closingText ?? defaultClosing;
  // Platz für die Fußzeile: Spalten aus den Firmeneinstellungen (Leiste mit getönter Fläche, etwas mehr Rand)
  const footerReserveMm = editorial
    ? 10 + editorial.heightMm + FOOTER_AIR_MM
    : t.layout === "HORIZON"
      ? 10 + 2 * LEISTE.footerPadMm + footerLines * 3.45 + FOOTER_AIR_MM
      : 10 + 3 + footerLines * 3.45 + FOOTER_AIR_MM;

  // EPC-QR (SEPA-GiroCode, Version 002): Banking-Apps übernehmen Empfänger, IBAN, Betrag und Verwendungszweck
  const giroCode =
    t.layout === "HORIZON" && t.showGiroCode && doc.kind === "INVOICE" && c?.iban && calc.gross > 0
      ? qrMatrix(["BCD", "002", "1", "SCT", c.bic ?? "", (c.accountHolder || c.companyName).slice(0, 70), c.iban.replace(/\s/g, ""), `EUR${calc.gross.toFixed(2)}`, "", "", (doc.number ?? T.invoice).slice(0, 140)].join("\n"))
      : null;

  const b = doc.buyer;
  const salutation = structure?.salutation.trim() || salutationFor(b.contact, lang);
  const country = (code: string) => COUNTRY_NAMES[lang][code] ?? code;
  const buyerLines = [
    b.name || T.recipient,
    b.contact,
    b.street,
    [b.zip, b.city].filter(Boolean).join(" "),
    // Ausland: Land in Großbuchstaben (Postvorgabe); Inland ohne Land
    b.countryCode && b.countryCode !== "DE" ? country(b.countryCode).toUpperCase() : "",
  ].filter(Boolean);

  return {
    isInvoice,
    isDraft: doc.isDraft,
    title: isCancellation ? T.cancellation : isInvoice ? T.invoice : T.quote,
    number,
    info,
    layout: t.layout,
    language: lang,
    firstTopMm: firstContentTopMm(t, info.length),
    titleLine: doc.number
      ? `${isCancellation ? T.cancellation : isInvoice ? T.invoice : T.quote} ${T.no} ${doc.number}`
      : `${isCancellation ? T.cancellation : isInvoice ? T.invoice : T.quote} (${T.draft})`,
    giroCode,
    senderLine: c ? [c.companyName, c.street, `${c.zip} ${c.city}`].join(" · ") : "Absender",
    buyerLines,
    salutation,
    subject: doc.subject?.trim() || null,
    intro: doc.introText ?? defaultIntro,
    closing: closingText,
    columns,
    rows,
    totals,
    grossLabel: isCancellation ? T.cancellationTotal : isInvoice ? T.invoiceTotal : T.quoteTotal,
    grossValue: formatCurrency(calc.gross),
    estimate: hasEstimates
      ? { label: T.estimates(!smallBusiness), value: range(estimateMin, estimateMax) }
      : null,
    notes: notes.filter(Boolean),
    extras: [
      { key: "costNotes" as const, title: T.costNotes, items: structure?.costNotes ?? [] },
      { key: "conditions" as const, title: T.conditions, items: structure?.conditions ?? [] },
      { key: "notIncluded" as const, title: T.notIncluded, items: structure?.notIncluded ?? [] },
      // Einfaches Angebot: Zahlungsplan als eigene Liste unter der Summe (gegliedert: unter der Kostentabelle)
      { key: "paymentPlan" as const, title: T.paymentPlan, items: doc.kind === "QUOTE" && !structured && structure?.paymentPlan ? planLines(structure.paymentPlan, calc.net, (v) => docMoney(lang, v), lang) : [] },
    ]
      .map((e) => ({ ...e, items: e.items.map((x) => x.trim()).filter(Boolean) }))
      .filter((e) => e.items.length > 0),
    footer,
    editorialFooter: editorial,
    // Abstand unten (10 mm) + Fußzeile + Luft zum Inhalt
    footerReserveMm,
    signature: c?.ownerName ?? c?.companyName ?? "",
    signoff: /^(lieb|hallo|hi\b|hello|moin|servus|guten tag)/i.test(salutation) ? T.regardsInformal : T.regards,
    proposal:
      doc.kind === "QUOTE" && structured && structure
        ? buildProposal({ number, issueDate: doc.issueDate, validUntil: doc.validUntil, subject: doc.subject ?? "", smallBusiness, items: doc.items, calc, structure, lang })
        : null,
    calc,
  };
}

/** QR-Code als Matrix (true = dunkles Modul); Fehlerkorrektur M wie vom EPC empfohlen */
function qrMatrix(text: string): boolean[][] | null {
  try {
    const { modules } = createQr(text, { errorCorrectionLevel: "M" });
    return Array.from({ length: modules.size }, (_, y) => Array.from({ length: modules.size }, (_, x) => !!modules.get(x, y)));
  } catch {
    return null;
  }
}
