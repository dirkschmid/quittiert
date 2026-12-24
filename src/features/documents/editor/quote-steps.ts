import { type CalcLine, parseDecimal } from "@/lib/calc";
import { allSections, type DocumentStructure, type QuoteSection, sectionKind, type SectionKind } from "../structure";
import type { DraftItem } from "../types";
import { formatOnBlur, parseRange } from "./items-table";

/** Was Angebote zusätzlich können: Richtwerte mit Spanne, Optionen, laufende Kosten. Rechnet wie `proposal-model.ts`. */

type Currency = (n: number) => string;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Schalter „Richtwert“ an der Position nur, wo nicht schon der Abschnitt entscheidet; „bis“ nur bei Richtwerten */
export const estimateOptions = (quote: boolean, section: QuoteSection | undefined, item: DraftItem, items: DraftItem[]) => {
  const kind = section && sectionKind(section);
  const own = quote && (!kind || kind === "fest");
  // Einzelne Pauschale: Die Obergrenze steht als „Pauschale bis“ am Abschnitt, zwei Wege wären einer zu viel
  const flat = kind === "richtwert" && !item.quantityMax && isSingleFlat(items.filter((it) => it.section === section?.key));
  return { toggle: own, range: quote && !flat && (kind === "richtwert" || (own && item.estimate)) };
};

/** Menge beim Tippen: roh übernehmen. „5–12“ erst beim Verlassen zerlegen, sonst machte „5–1“ schon eine Spanne daraus. */
export const quantityPatch = (raw: string, item: Pick<DraftItem, "quantityMax">, range: boolean): Pick<DraftItem, "quantity" | "quantityMax"> => ({ quantity: raw, quantityMax: range ? item.quantityMax : "" });

/** Menge beim Verlassen: deutsche Form, eine Spanne füllt „bis“. `dropped`: Spannen gibt es hier nicht, die untere Zahl bleibt */
export function quantityCommit(raw: string, item: Pick<DraftItem, "quantity" | "quantityMax">, range: boolean): { patch: Pick<DraftItem, "quantity" | "quantityMax"> | null; dropped: boolean } {
  const typed = parseRange(raw);
  const quantity = quantityOnBlur(typed?.min ?? raw);
  const quantityMax = typed && range ? quantityOnBlur(typed.max) : item.quantityMax;
  return { patch: quantity === item.quantity && quantityMax === item.quantityMax ? null : { quantity, quantityMax }, dropped: !!typed && !range };
}
export const quantityOnBlur = (raw: string) => formatOnBlur(raw.replace(/\s*[-–]\s*$/, ""), 0);

export const rangeProblem = (item: Pick<DraftItem, "quantity" | "quantityMax">) => (item.quantityMax.trim() && parseDecimal(item.quantityMax) <= parseDecimal(item.quantity) ? "Muss größer sein als die Menge" : null);

const netOf = (item: DraftItem, line?: CalcLine): [number, number] => {
  const min = line?.net ?? 0;
  const max = parseDecimal(item.quantityMax);
  if (!item.estimate || !item.quantityMax.trim() || max <= parseDecimal(item.quantity)) return [min, min];
  return [min, r2(max * parseDecimal(item.unitPrice) * (1 - parseDecimal(item.discountPercent) / 100))];
};
const span = ([min, max]: [number, number], currency: Currency) => (max - min < 0.005 ? currency(min) : `${currency(min).replace(/\s*€$/, "")}–${currency(max)}`);

/** Betrag einer Position, bei Richtwerten die Spanne: „400,00–560,00 €“ */
export function itemAmount(item: DraftItem, line: CalcLine | undefined, currency: Currency, section?: QuoteSection, items: DraftItem[] = []) {
  const net = netOf(item, line);
  return span([net[0], (section && flatMax(section, items, net[0])) || net[1]], currency);
}

/** „Pauschale bis“ eines Richtwerts mit genau einer Pauschal-Position */
const flatMax = (section: QuoteSection, items: DraftItem[], min: number) =>
  sectionKind(section) === "richtwert" && section.amountMax && section.amountMax > min && isSingleFlat(items.filter((it) => it.section === section.key)) ? r2(section.amountMax) : null;

/** Fester Abschnitt, in dem nur Richtwerte stehen: Im Angebot ist er selbst einer */
const shownKind = (section: QuoteSection, items: DraftItem[]): SectionKind => {
  const own = items.filter((it) => it.section === section.key);
  return sectionKind(section) === "fest" && own.length > 0 && own.every((it) => it.estimate) ? "richtwert" : sectionKind(section);
};

const sectionNet = (section: QuoteSection, items: DraftItem[], lines: CalcLine[]): [number, number] => {
  // Einzelne Richtwerte in einem festen Abschnitt zählen nicht zu seiner Summe
  const binding = shownKind(section, items) === "fest";
  const sum = items
    .flatMap((item, i) => (item.section === section.key && !(binding && item.estimate) ? [netOf(item, lines[i])] : []))
    .reduce<[number, number]>((x, n) => [r2(x[0] + n[0]), r2(x[1] + n[1])], [0, 0]);
  return [sum[0], flatMax(section, items, sum[0]) ?? sum[1]];
};

/** Genau eine Pauschal-Position: dann gibt es „Pauschale bis“ statt einer Mengenspanne */
export const isSingleFlat = (items: DraftItem[]) => items.length === 1 && items[0].unitCode === "LS";

const cycle = (section: QuoteSection) => (section.cycle === "MONTH" ? " pro Monat" : section.cycle === "YEAR" ? " pro Jahr" : "");

/** Summe eines Abschnitts, wie sie im Angebot steht: Spanne bei Richtwerten, Takt bei laufenden Kosten */
export const sectionAmount = (section: QuoteSection, items: DraftItem[], lines: CalcLine[], currency: Currency) => span(sectionNet(section, items, lines), currency) + cycle(section);

const KIND_LABEL: Record<SectionKind, string> = { fest: "", richtwert: "Richtwert", option: "Option", recurring: "Laufend" };
/** Was vor dem Betrag steht; leer, wenn er zur Summe zählt */
export const sectionLabel = (section: QuoteSection, items: DraftItem[]) => KIND_LABEL[shownKind(section, items)];

/** Was neben der Angebotssumme steht: alle Richtwerte zusammen, jede Option und alles Laufende einzeln */
export function quoteExtras(structure: DocumentStructure | null, items: DraftItem[], lines: CalcLine[], currency: Currency): { label: string; value: string }[] {
  const sections = allSections(structure).map((x) => x.section);
  const single = sections.filter((s) => ["option", "recurring"].includes(sectionKind(s)) && items.some((it) => it.section === s.key));
  const known = new Map(sections.map((s) => [s.key, sectionKind(s)]));
  const total: [number, number] = [0, 0];
  const add = ([min, max]: [number, number]) => {
    total[0] = r2(total[0] + min);
    total[1] = r2(total[1] + max);
  };
  for (const s of sections) if (sectionKind(s) === "richtwert") add(sectionNet(s, items, lines));
  items.forEach((it, i) => it.estimate && ["fest", undefined].includes(known.get(it.section)) && add(netOf(it, lines[i])));
  return [
    ...(total[1] > 0 ? [{ label: "Richtwerte, unverbindlich", value: span(total, currency) }] : []),
    ...single.map((s) => ({ label: `${KIND_LABEL[sectionKind(s)]}: ${s.key} ${s.title}`.trim(), value: sectionAmount(s, items, lines, currency) })),
  ];
}

/**
 * Positionen, die neu sind oder den Abschnitt gewechselt haben, übernehmen dessen Art: Nur „fest“ zählt zur Summe,
 * Spannen gibt es nur bei Richtwerten. Alles andere bleibt unberührt.
 */
export function withSectionKinds(before: DraftItem[], after: DraftItem[], structure: DocumentStructure | null): DraftItem[] {
  if (before === after || !structure?.parts.length) return after;
  const kinds = new Map(allSections(structure).map(({ section }) => [section.key, sectionKind(section)]));
  const old = new Map(before.map((it) => [it.key, it.section]));
  return after.map((it) => {
    const kind = kinds.get(it.section);
    if (!kind || old.get(it.key) === it.section) return it;
    // Zurückgeholte Position in einem festen Abschnitt: ihr eigener Richtwert bleibt
    if (!old.has(it.key) && kind === "fest") return it;
    return { ...it, estimate: kind !== "fest", quantityMax: kind === "richtwert" ? it.quantityMax : "" };
  });
}
