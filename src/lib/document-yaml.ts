import { dump } from "js-yaml";
import { addressLine, blockLine, blockLineFor, hasEnglish, type ConditionBlockData } from "@/features/conditions/blocks";
import { sectionKind, type QuoteSection } from "@/features/documents/structure";
import type { DocumentDraft, DraftItem } from "@/features/documents/types";
import { parseDecimal } from "@/lib/calc";

/**
 * Entwurf → YAML Format 3 („Als YAML kopieren“): der Rückweg zum Chat mit Claude. Ergibt beim Import dasselbe
 * Dokument (Positionen, Gliederung, Arten, Konditionen); Preise stehen immer ausdrücklich da, Sätze nicht.
 * Unverändert übernommene Textbausteine erscheinen als Kürzel, angepasste als eigener Text.
 */

type Obj = Record<string, unknown>;
const n = (s: string) => {
  const v = parseDecimal(s);
  return Math.round(v * 10000) / 10000;
};
/** Leere Felder weglassen, damit das YAML kurz bleibt */
const compact = (o: Obj): Obj => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== undefined && v !== null && v !== false && !(Array.isArray(v) && v.length === 0)));
const qty = (it: DraftItem) => (it.quantityMax ? `${n(it.quantity)}-${n(it.quantityMax)}` : n(it.quantity));
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
/** Umsatzsteuer-Hinweise, die der Import aus `ust` erzeugt */
const UST_LINES = ["**Umsatzsteuer:** Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.", "**Umsatzsteuer:** Alle Beträge verstehen sich zuzüglich der gesetzlichen Umsatzsteuer."];
const UNIT_WORD: Record<string, string> = { C62: "stk", MON: "monat", LS: "pauschal", HUR: "h", DAY: "tag" };

/** Position als Objekt (einfache Liste und Aufwand-Abschnitte) */
function position(it: DraftItem, opts: { section?: boolean; quote: boolean }): Obj {
  const base: Obj = { abschnitt: opts.section ? it.section : "", leistung: it.title };
  if (it.unitCode === "LS" && n(it.quantity) === 1 && !it.quantityMax) return compact({ ...base, pauschale: n(it.unitPrice), beschreibung: lines(it.description).join("\n"), richtwert: opts.quote && it.estimate });
  const amount = it.unitCode === "HUR" ? { stunden: qty(it) } : it.unitCode === "DAY" ? { tage: qty(it), einheit: "tag" } : { menge: qty(it), einheit: UNIT_WORD[it.unitCode] ?? "" };
  return compact({ ...base, ...amount, preis: n(it.unitPrice), beschreibung: lines(it.description).join("\n"), richtwert: opts.quote && it.estimate && !it.quantityMax });
}

/** „• Punkt“ und „Block:“-Zeilen aus dem Detailtext → leistungen (wie beim Import einer Pauschale) */
function bullets(description: string): unknown[] {
  const out: unknown[] = [];
  let block: { block: string; punkte: string[] } | null = null;
  for (const l of lines(description)) {
    if (!l.startsWith("•") && l.endsWith(":")) {
      block = { block: l.slice(0, -1), punkte: [] };
      out.push(block);
    } else {
      const t = l.replace(/^•\s*/, "");
      if (block) block.punkte.push(t);
      else out.push(t);
    }
  }
  return out;
}

function section(sec: QuoteSection, items: DraftItem[], warnings: string[]): Obj {
  const kind = sectionKind(sec);
  const flatItem = items.length === 1 && ["LS", "MON", "ANN"].includes(items[0].unitCode) && n(items[0].quantity) === 1 ? items[0] : null;
  const head: Obj = {
    titel: sec.title,
    verbindlichkeit: kind === "richtwert" ? "richtwert" : kind === "option" ? "option" : "",
    meta: sec.period,
    rechnung: sec.billing,
    festlegung: sec.condition,
    beschreibung: sec.description,
    summe_label: sec.sumLabel,
    kosten_titel: sec.costTitle,
  };
  const tail: Obj = { hinweise: sec.notes, ergebnis: sec.result };
  if (flatItem) {
    const price = n(flatItem.unitPrice);
    return compact({
      ...head,
      preis: "pauschale",
      takt: sec.cycle === "MONTH" ? "monatlich" : sec.cycle === "YEAR" ? "jaehrlich" : "",
      intervall: sec.invoiceInterval === "MONTH" ? "monat" : sec.invoiceInterval === "QUARTER" ? "quartal" : sec.invoiceInterval === "YEAR" ? "jahr" : "",
      im_voraus: sec.inAdvance,
      betrag: sec.amountMax && kind === "richtwert" && sec.amountMax > price ? [price, sec.amountMax] : price,
      leistungen: bullets(flatItem.description),
      ...tail,
    });
  }
  if (sec.cycle) warnings.push(`Abschnitt ${sec.key}: Ein wiederkehrender Betrag braucht genau eine Pauschal-Position; der Takt fehlt im YAML.`);
  return compact({
    ...head,
    preis: "aufwand",
    einheit: items.length > 0 && items.every((it) => it.unitCode === "DAY") ? "tag" : "",
    leistungen: items.map((it) => {
      const p = position(it, { quote: true });
      delete p.richtwert; // Richtwert steht am Abschnitt
      return p;
    }),
    ...tail,
  });
}

export function draftToYaml(
  d: DocumentDraft,
  opts: { blocks?: (Pick<ConditionBlockData, "key" | "title" | "text"> & Partial<Pick<ConditionBlockData, "titleEn" | "textEn">>)[]; customerShortCode?: string | null; sourceNumber?: string | null } = {},
): { yaml: string; warnings: string[] } {
  const warnings: string[] = [];
  const quote = d.type === "QUOTE";
  const s = d.structure;
  const b = d.buyer;
  const kunde = opts.customerShortCode
    ? compact({ kuerzel: opts.customerShortCode, name: b.name })
    : compact({ name: b.name, ansprechpartner: b.contact, adresse: [b.street, [b.zip, b.city].filter(Boolean).join(" ")].filter(Boolean), land: b.countryCode !== "DE" ? b.countryCode : "" });

  // Leistungszeitraum: ganzer Monat → „2026-11“, sonst { von, bis }
  let leistungszeitraum: unknown = "";
  if (!quote && d.serviceDateStart) {
    const [y, m] = d.serviceDateStart.split("-");
    const last = new Date(Date.UTC(Number(y), Number(m), 0)).getUTCDate();
    leistungszeitraum =
      d.serviceDateStart.endsWith("-01") && d.serviceDateEnd === `${y}-${m}-${last}` ? `${y}-${m}` : d.serviceDateEnd ? { von: d.serviceDateStart, bis: d.serviceDateEnd } : d.serviceDateStart;
  }

  const conditions = s?.conditions ?? [];
  const bausteine: string[] = [];
  const individuell: string[] = [];
  for (const line of conditions) {
    // Unverändert, in einer der beiden Sprachen, per Sie oder Du: als Kürzel (der Import setzt Sprache und Ansprache des Kunden ein)
    const block = opts.blocks?.find((x) => addressLine(blockLine(x), false) === addressLine(line.trim(), false) || (hasEnglish(x) && blockLineFor(x, "EN") === line.trim()));
    if (block) bausteine.push(block.key);
    else if (UST_LINES.includes(line.trim())) bausteine.push("ust");
    else individuell.push(line);
  }
  // Der Import liest die Schlüssel in ihrer Reihenfolge: beginnt das Dokument mit eigenem Text, steht individuell vorn
  const konditionen =
    bausteine.length || individuell.length
      ? individuell.length && conditions[0] === individuell[0]
        ? compact({ individuell, bausteine })
        : compact({ bausteine, individuell })
      : "";

  const parts = s?.parts ?? [];
  const body: Obj = {};
  if (!quote || parts.length === 0) {
    if (quote && d.items.some((it) => it.section)) warnings.push("Positionen mit Abschnitt ohne Gliederung: der Abschnitt fehlt im YAML.");
    body.positionen = d.items.map((it) => position(it, { section: !quote && !!opts.sourceNumber, quote }));
  } else {
    const secs = (p: (typeof parts)[number]) => p.sections.map((sec) => section(sec, d.items.filter((it) => it.section === sec.key), warnings));
    if (d.items.some((it) => !it.section)) warnings.push("Positionen ohne Abschnitt fehlen im YAML (Format 3 gliedert entweder ganz oder gar nicht).");
    if (parts.length === 1 && !parts[0].key) body.abschnitte = secs(parts[0]);
    else body.teile = parts.map((p) => compact({ titel: p.title, kurz: p.summary, zeitraum: p.period, beschreibung: p.description, abschnitte: secs(p) }));
  }

  const doc = compact({
    format: 3,
    art: quote ? "angebot" : "rechnung",
    bezug: !quote && opts.sourceNumber ? { angebot: opts.sourceNumber } : "",
    kunde,
    datum: d.issueDate,
    betreff: d.subject,
    gueltig_bis: quote ? d.validUntil : "",
    leistungszeitraum,
    anrede: s?.salutation ?? "",
    einleitung: d.introText,
    ...body,
    kosten_hinweise: s?.costNotes ?? [],
    konditionen,
    nicht_enthalten: s?.notIncluded ?? [],
    nicht_enthalten_einleitung: s?.notIncluded.length ? s.notIncludedIntro : "",
    schluss: d.closingText,
  });
  return { yaml: dump(doc, { lineWidth: 120, noRefs: true }), warnings };
}
