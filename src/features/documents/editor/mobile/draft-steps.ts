import { parseDecimal } from "@/lib/calc";
import { unitLabel } from "@/lib/units";
import type { Requirement } from "../../requirements";
import { type DraftItem, newItem } from "../../types";

/** Seite im Handy-Editor. `back`: von dort geöffnet, „Fertig“ führt dorthin zurück */
export type MobileView = ({ page: "buyer" | "dates" | "text" | "closing" | "plan" | "scope" | "more" | "check" } | { page: "item"; key: string } | { page: "part"; part: number } | { page: "section"; part: number; index: number }) & { back?: "check" };

export const isBlankItem = (it: DraftItem) => !it.title.trim() && !it.unitPrice.trim() && !it.description.trim() && !it.receiptId;

const decimal = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 4, useGrouping: false });

/** Menge mit Plus und Minus: Tage in halben Schritten, sonst ganze. Minus endet bei null, von Hand geht jede Zahl. */
export function stepQuantity(item: Pick<DraftItem, "quantity" | "unitCode">, direction: 1 | -1): string {
  const now = parseDecimal(item.quantity);
  const next = now + direction * (item.unitCode === "DAY" ? 0.5 : 1);
  return decimal(now >= 0 ? Math.max(0, next) : next);
}

/** Zweite Zeile einer Position: „3 Std. × 100,00 €“, mit Rabatt dahinter */
export function itemSummary(item: DraftItem, currency: (n: number) => string): string {
  const quantity = item.quantityMax ? `${item.quantity}–${item.quantityMax}` : item.quantity || "0";
  const discount = parseDecimal(item.discountPercent);
  return `${quantity} ${unitLabel(item.unitCode)} × ${currency(parseDecimal(item.unitPrice))}${discount ? `, ${decimal(discount)} % Rabatt` : ""}`;
}

/**
 * Neue Position: nutzt eine leere Zeile weiter, statt eine zweite anzulegen. `after`: hinter dieser Position und in
 * ihrem Abschnitt („Nächste“), `section`: am Ende dieses Abschnitts. Der Steuersatz kommt nie von der Vorzeile (sonst stille 7-%-Fehler).
 */
export function withNewItem(items: DraftItem[], opts: { smallBusiness: boolean; reverseCharge: boolean; after?: string; section?: string }): { items: DraftItem[]; key: string } {
  const at = items.findIndex((it) => it.key === opts.after);
  const previous = at >= 0 ? items[at] : undefined;
  const section = previous?.section ?? opts.section ?? "";
  const blank = items.find((it) => isBlankItem(it) && it.section === section);
  if (blank) return { items, key: blank.key };
  // Einzige, noch leere Zeile: zieht in den Abschnitt um, statt daneben als „Ohne Bezeichnung“ aufzutauchen
  if (items.length === 1 && isBlankItem(items[0])) return { items: [{ ...items[0], section }], key: items[0].key };
  const item: DraftItem = {
    ...newItem(opts.smallBusiness ? "0" : "19"),
    // Einheit nur aus demselben Abschnitt: Nach Einsatztagen ist eine Bahnfahrt kein Tag
    unitCode: (previous ?? items.findLast((it) => it.section === section))?.unitCode ?? "C62",
    section,
    estimate: previous?.estimate ?? false,
    ...(opts.reverseCharge && { taxRate: "0", taxCategory: "AE" as const }),
  };
  const next = [...items];
  next.splice(at >= 0 ? at + 1 : items.length, 0, item);
  return { items: next, key: item.key };
}

/** USt.-Satz einer Position samt passender Steuerart; ein Satz über 0 % mit Befreiungsgrund ließe sich nicht speichern */
export const withTaxRate = (taxRate: DraftItem["taxRate"]): Pick<DraftItem, "taxRate" | "taxCategory"> => ({ taxRate, taxCategory: Number(taxRate) > 0 ? "S" : "E" });

/** Position ans Ende eines anderen Abschnitts ("" = ohne Abschnitt). Menge, Preis und ob sie zählt, bleiben. */
export function withSection(items: DraftItem[], key: string, section: string): DraftItem[] {
  const item = items.find((it) => it.key === key);
  if (!item || item.section === section) return items;
  const rest = items.filter((it) => it.key !== key);
  const last = rest.findLastIndex((it) => it.section === section);
  rest.splice(last >= 0 ? last + 1 : rest.length, 0, { ...item, section });
  return rest;
}

/** Leere Zeilen beim Schließen entfernen; die letzte bleibt, daran hängt die Steuerart eines neuen Entwurfs */
export function withoutBlankItems(items: DraftItem[]): DraftItem[] {
  const filled = items.filter((it) => !isBlankItem(it));
  if (filled.length === items.length) return items;
  // Ohne Abschnitt, sonst hielte die unsichtbare Zeile ihn besetzt
  return filled.length ? filled : items.slice(0, 1).map((it) => ({ ...it, section: "", estimate: false, quantityMax: "" }));
}

/** Entfernte Position zurückholen, ohne anzufassen, was seitdem dazukam. `sections`: Gibt es ihren Abschnitt nicht mehr, steht sie ohne. */
export function withRestoredItem(items: DraftItem[], item: DraftItem, index: number, sections?: string[]): DraftItem[] {
  if (items.some((it) => it.key === item.key && !isBlankItem(it))) return items;
  const next = items.filter((it) => it.key !== item.key);
  next.splice(Math.min(index, next.length), 0, sections && !sections.includes(item.section) ? { ...item, section: "" } : item);
  return next;
}

/** Wohin ein fehlender Punkt führt; null = nicht im Dokument zu lösen (Einstellungen) */
export function requirementView(r: Requirement, items: DraftItem[]): MobileView | null {
  switch (r.field) {
    case "seller":
      return null;
    case "buyer":
      return { page: "buyer", back: "check" };
    case "serviceDateStart":
    case "serviceDateEnd":
    case "dueDate":
    case "validUntil":
      return { page: "dates", back: "check" };
    case "taxExemptionReason": {
      const exempt = items.find((it) => it.taxRate === "0" && it.taxCategory === "E");
      return exempt ? { page: "item", key: exempt.key, back: "check" } : null;
    }
    default: {
      if (r.message.startsWith("Zahlungsplan")) return { page: "plan", back: "check" };
      const index = Number(r.message.match(/^Position (\d+)/)?.[1] ?? 0) - 1;
      const item = items[index] ?? items[0];
      return item ? { page: "item", key: item.key, back: "check" } : null;
    }
  }
}

/** Position entfernen. Die letzte Zeile bleibt leer stehen, daran hängt die Steuerart eines neuen Entwurfs */
export function withoutItem(items: DraftItem[], item: DraftItem): DraftItem[] {
  const rest = items.filter((it) => it.key !== item.key);
  return rest.length ? rest : [{ ...item, title: "", description: "", unitPrice: "", quantity: "1", quantityMax: "", discountPercent: "", articleNumber: "", receiptId: undefined, section: "", estimate: false }];
}

/** Position an die Stelle einer anderen, auch in deren Abschnitt. Nach unten landet sie dahinter, sonst davor. */
export function withItemAt(items: DraftItem[], key: string, target: string): DraftItem[] {
  const from = items.findIndex((it) => it.key === key);
  const to = items.findIndex((it) => it.key === target);
  if (from < 0 || to < 0 || from === to) return items;
  const down = items[from].section === items[to].section && from < to;
  const rest = items.filter((it) => it.key !== key);
  rest.splice(rest.findIndex((it) => it.key === target) + (down ? 1 : 0), 0, { ...items[from], section: items[to].section });
  return rest;
}

/** Eine Stelle hoch oder runter; am Rand in den Nachbarabschnitt. `order`: Abschnitte in Druckreihenfolge */
export function withItemStep(items: DraftItem[], key: string, direction: 1 | -1, order: string[] = []): DraftItem[] {
  const item = items.find((it) => it.key === key);
  if (!item) return items;
  const own = items.filter((it) => it.section === item.section);
  const next = own[own.findIndex((it) => it.key === key) + direction];
  if (next) return withItemAt(items, key, next.key);
  const at = order.indexOf(item.section);
  const section = at < 0 ? undefined : order[at + direction];
  if (section === undefined) return items;
  if (direction < 0) return withSection(items, key, section);
  const first = items.find((it) => it.section === section);
  return first ? withItemAt(items, key, first.key) : withSection(items, key, section);
}
