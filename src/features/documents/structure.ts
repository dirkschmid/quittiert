import { z } from "zod";
import { paymentPlanSchema } from "./payment-plan";

/**
 * Gliederung mehrteiliger Angebote (und daraus erstellter Rechnungen): Teile (A, B, C) mit Abschnitten
 * (A1, A2 …), dazu Anrede, Kostenhinweise, individuelle Konditionen und „nicht enthalten“.
 * Positionen verweisen über `DocumentItem.section` auf die Kennung ihres Abschnitts.
 * Gespeichert als JSON in `Document.structure`; client-sicher (Editor, Vorschau, PDF).
 */

const text = (max: number) => z.string().max(max).default("");
const lines = z.array(z.string().max(1000)).max(50).default([]);

export const sectionSchema = z.object({
  key: z.string().trim().min(1, "Kennung fehlt").max(12),
  title: text(200),
  period: text(120),
  description: text(4000),
  result: text(2000),
  notes: lines,
  billing: text(500),
  /** ganzer Abschnitt als unverbindlicher Richtwert */
  estimate: z.boolean().default(false),
  /**
   * Abrechnungsart für die Darstellung: hours = Stundenkontingent nach Aufwand, days = Tagessätze,
   * flat = Pauschale (Summe der Stunden × Satz, als ein Betrag; in der Rechnung eine Position), "" = automatisch
   */
  mode: z.enum(["", "hours", "days", "flat"]).default(""),
  /** Option: nur auf Wunsch, zählt nicht zur Angebotssumme (Positionen sind davon ausgenommen wie Richtwerte) */
  option: z.boolean().default(false),
  /** Wiederkehrender Betrag: Takt des Betrags der Position, "" = einmalig. Steht unter „Laufende Kosten“, nicht in der Summe */
  cycle: z.enum(["", "MONTH", "YEAR"]).default(""),
  /** Wie oft die wiederkehrende Rechnung entsteht, "" = wie der Takt */
  invoiceInterval: z.enum(["", "MONTH", "QUARTER", "YEAR"]).default(""),
  /** Abrechnung im Voraus (Stichtag = Beginn des abgerechneten Zeitraums) */
  inAdvance: z.boolean().default(false),
  /** Richtwert: wovon der Betrag abhängt („Verbindlich nach Abschluss des Konzepts 2026“) */
  condition: text(500),
  /** Beschriftung der Summenzeile statt „Pauschale“ */
  sumLabel: text(120),
  /** Bezeichnung in der Kostenübersicht statt des Titels */
  costTitle: text(200),
  /** Richtwert-Pauschale: Obergrenze des Betrags (die Position trägt die Untergrenze), null = keine Spanne */
  amountMax: z.number().positive().max(100_000_000).nullable().default(null),
});

/** Wie ein Abschnitt in Summen und Kostenübersicht zählt */
export type SectionKind = "fest" | "richtwert" | "option" | "recurring";
// Eine Option mit Takt bleibt eine Option (Anzeige „Option“, Betrag „pro Monat“); ohne Option ist ein Takt „laufende Kosten“
export const sectionKind = (s: Pick<QuoteSection, "estimate" | "option" | "cycle">): SectionKind => (s.option ? "option" : s.cycle ? "recurring" : s.estimate ? "richtwert" : "fest");

export type SectionMode = z.infer<typeof sectionSchema>["mode"];
export const SECTION_MODES: { value: SectionMode; label: string }[] = [
  { value: "", label: "Automatisch" },
  { value: "hours", label: "Stundenkontingent" },
  { value: "days", label: "Tagessatz" },
  { value: "flat", label: "Pauschale" },
];

export const partSchema = z.object({
  /** leer = Abschnitte ohne übergeordneten Teil */
  key: z.string().trim().max(12).default(""),
  title: text(200),
  /** Kurzbeschreibung für die Übersicht auf Seite 1 */
  summary: text(500),
  period: text(120),
  description: text(4000),
  sections: z.array(sectionSchema).max(60).default([]),
});

export const structureSchema = z
  .object({
    salutation: text(200),
    parts: z.array(partSchema).max(26).default([]),
    costNotes: lines,
    conditions: lines,
    notIncluded: lines,
    /** Satz über der Liste „Nicht enthalten“, z. B. „Diese Leistungen biete ich bei Bedarf gesondert an:“ */
    notIncludedIntro: text(300),
    /** Zahlungsplan (Abschläge, Schlussrechnung), nur bei Angeboten; null = ohne */
    paymentPlan: paymentPlanSchema.nullable().default(null),
  })
  .superRefine((s, ctx) => {
    const seen = new Set<string>();
    s.parts.forEach((p, pi) =>
      p.sections.forEach((sec, si) => {
        if (seen.has(sec.key)) ctx.addIssue({ code: "custom", path: ["parts", pi, "sections", si, "key"], message: `Kennung ${sec.key} kommt doppelt vor` });
        seen.add(sec.key);
      }),
    );
  });

export type QuoteSection = z.infer<typeof sectionSchema>;
export type QuotePart = z.infer<typeof partSchema>;
export type DocumentStructure = z.infer<typeof structureSchema>;

export const EMPTY_STRUCTURE: DocumentStructure = { salutation: "", parts: [], costNotes: [], conditions: [], notIncluded: [], notIncludedIntro: "", paymentPlan: null };

export const newPart = (key: string): QuotePart => ({ key, title: "", summary: "", period: "", description: "", sections: [] });
export const newSection = (key: string): QuoteSection => ({
  key,
  title: "",
  period: "",
  description: "",
  result: "",
  notes: [],
  billing: "",
  estimate: false,
  mode: "",
  option: false,
  cycle: "",
  invoiceInterval: "",
  inAdvance: false,
  condition: "",
  sumLabel: "",
  costTitle: "",
  amountMax: null,
});

/** JSON aus der Datenbank → Gliederung; unlesbar oder leer → null. */
export function parseStructure(json: string | null | undefined): DocumentStructure | null {
  if (!json) return null;
  try {
    const r = structureSchema.safeParse(JSON.parse(json));
    return r.success && !isEmptyStructure(r.data) ? r.data : null;
  } catch {
    return null;
  }
}

export const isEmptyStructure = (s: DocumentStructure | null | undefined) =>
  !s || (!s.salutation.trim() && s.parts.length === 0 && !s.costNotes.length && !s.conditions.length && !s.notIncluded.length && !s.paymentPlan);

/** Gespeichert wird ohne leere Listenpunkte (z. B. ein angefangener, leerer eigener Punkt der Konditionen) */
const compactLines = (l: string[]) => l.map((x) => x.trim()).filter(Boolean);
export const serializeStructure = (s: DocumentStructure | null | undefined) => {
  if (!s) return null;
  const clean = { ...s, conditions: compactLines(s.conditions), costNotes: compactLines(s.costNotes), notIncluded: compactLines(s.notIncluded) };
  return isEmptyStructure(clean) ? null : JSON.stringify(clean);
};

/** Alle Abschnitte in Reihenfolge, mit ihrem Teil. */
export const allSections = (s: DocumentStructure | null | undefined) => (s?.parts ?? []).flatMap((p) => p.sections.map((sec) => ({ part: p, section: sec })));

/**
 * Teilmenge für eine Teilrechnung: nur die gewählten Abschnitte (leere Teile entfallen). Angebotsspezifisches
 * (Kostenhinweise, Konditionen, „nicht enthalten“) gehört nicht auf die Rechnung.
 */
export function pickSections(s: DocumentStructure, keys: Set<string>): DocumentStructure {
  return {
    salutation: s.salutation,
    parts: s.parts
      .map((p) => ({ ...p, sections: p.sections.filter((sec) => keys.has(sec.key)).map((sec) => ({ ...sec, estimate: false, option: false, cycle: "" as const, invoiceInterval: "" as const, inAdvance: false, condition: "", amountMax: null })) }))
      .filter((p) => p.sections.length > 0),
    costNotes: [],
    conditions: [],
    notIncluded: [],
    notIncludedIntro: "",
    // Der Zahlungsplan gehört zum Angebot, nicht auf die Rechnung
    paymentPlan: null,
  };
}

/** `**Fett:** Rest` → Abschnitte für die Darstellung (nur Fettdruck, sonst Klartext) */
export function richText(s: string): { text: string; bold: boolean }[] {
  return s
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) => (part.startsWith("**") && part.endsWith("**") ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }));
}

/** Kondition „**Abrechnung:** Text“ → Zwischentitel + Text (wie im Angebots-PDF) */
export function splitRemark(s: string): { title: string; text: string } {
  const m = s.match(/^\s*\*\*([^*]+?):?\*\*:?\s*([\s\S]*)$/);
  return m ? { title: m[1].trim(), text: m[2].trim() } : { title: "", text: s.trim() };
}

/** Vorläufige Kennung für neue Teile und Abschnitte im Editor; `normalizeOutline` vergibt die endgültige */
const TEMP_PREFIX = "neu";
export const tempKey = () => `${TEMP_PREFIX}${Date.now() % 100000}${Math.floor(Math.random() * 100)}`;
const isTempKey = (key: string) => key.startsWith(TEMP_PREFIX);

/** Höchste Nummer hinter dem Präfix („B“: B1, B3 → 3), 0 ohne Treffer */
const lastNumber = (prefix: string, keys: string[]) =>
  Math.max(0, ...keys.map((k) => (k.startsWith(prefix) && /^\d+$/.test(k.slice(prefix.length)) ? Number(k.slice(prefix.length)) : 0)));

/** Positionen, wie die Gliederung sie braucht (Editor und Tests) */
type OutlineItem = { section: string; estimate: boolean; quantityMax: string };

/**
 * Kennungen aus der Reihenfolge (Teile A, B, C …; Abschnitte A1, A2 …) und Positionen in Dokument-Reihenfolge:
 * erst Positionen ohne Abschnitt, dann je Abschnitt seine Positionen. Positionen folgen ihrem Abschnitt,
 * Verweise auf nicht (mehr) vorhandene Abschnitte werden gelöst. Ein Teil ohne Kennung (nur Abschnitte) bleibt ohne.
 *
 * `keep` für Rechnungen: Ihre Kennungen verweisen auf die Abschnitte des Angebots (danach richtet sich, was als
 * abgerechnet gilt) und bleiben deshalb stehen. Nur neue Teile und Abschnitte bekommen eine Kennung, und zwar eine,
 * die weder hier noch in `reserved` (Kennungen des Angebots) vorkommt.
 */
export function normalizeOutline<I extends OutlineItem>(structure: DocumentStructure, items: I[], keep?: { reserved: string[] }): { structure: DocumentStructure; items: I[] } {
  const map = new Map<string, string>();
  const taken = keep ? [...keep.reserved, ...structure.parts.flatMap((p) => [p.key, ...p.sections.map((s) => s.key)])].filter((k) => !isTempKey(k)) : [];
  let letter = keep ? Math.max(0, ...taken.filter((k) => /^[A-Z]/.test(k)).map((k) => k.charCodeAt(0) - 64)) : 0;
  const parts = structure.parts.map((p) => {
    const key = keep && !isTempKey(p.key) ? p.key : p.key === "" && structure.parts.length === 1 ? "" : String.fromCharCode(65 + letter++);
    const prefix = key || "A";
    return {
      ...p,
      key,
      sections: p.sections.map((s, si) => {
        const next = !keep ? `${prefix}${si + 1}` : isTempKey(s.key) ? `${prefix}${lastNumber(prefix, taken) + 1}` : s.key;
        if (keep) taken.push(next);
        map.set(s.key, next);
        return { ...s, key: next };
      }),
    };
  });
  const moved = items.map((it) => (it.section && map.has(it.section) ? { ...it, section: map.get(it.section)! } : it.section ? { ...it, section: "" } : it));
  const order = parts.flatMap((p) => p.sections.map((s) => s.key));
  const sorted = [...moved.filter((it) => !it.section), ...order.flatMap((k) => moved.filter((it) => it.section === k))];
  return { structure: { ...structure, parts }, items: sorted };
}

/** Die vier Arten eines Abschnitts als eine Wahl im Editor */
export const SECTION_KINDS: { value: SectionKind; label: string; note: string }[] = [
  { value: "fest", label: "Fest", note: "Zählt zur Angebotssumme." },
  { value: "richtwert", label: "Richtwert", note: "Unverbindliche Schätzung, als Spanne gezeigt, nicht in der Angebotssumme." },
  { value: "option", label: "Option", note: "Nur auf Wunsch. Steht unter „Optionen“, nicht in der Angebotssumme." },
  { value: "recurring", label: "Laufend", note: "Wiederkehrender Betrag. Steht unter „Laufende Kosten“, nicht in der Angebotssumme." },
];

/**
 * Art eines Abschnitts setzen. Ob eine Position zur Summe zählt, steht an der Position (`estimate`):
 * nur „fest“ zählt, Richtwert, Option und laufend nicht. „Fest“ löst Mengenspannen auf.
 */
export function withSectionKind<I extends OutlineItem>(section: QuoteSection, items: I[], kind: SectionKind): { section: QuoteSection; items: I[] } {
  const next: QuoteSection = {
    ...section,
    estimate: kind === "richtwert",
    option: kind === "option",
    cycle: kind === "recurring" ? section.cycle || "MONTH" : kind === "option" ? section.cycle : "",
    invoiceInterval: kind === "recurring" || (kind === "option" && section.cycle) ? section.invoiceInterval : "",
    inAdvance: kind === "recurring" || (kind === "option" && section.cycle) ? section.inAdvance : false,
    condition: kind === "richtwert" || kind === "option" ? section.condition : "",
    amountMax: kind === "richtwert" ? section.amountMax : null,
  };
  const excluded = kind !== "fest";
  return {
    section: next,
    items: items.map((it) => (it.section === section.key ? { ...it, estimate: excluded, quantityMax: kind === "richtwert" ? it.quantityMax : "" } : it)),
  };
}
