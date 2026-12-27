"use server";

import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import type { RecurringInterval } from "@/lib/recurring";
import { createRecurringFromDraft, type RecurringMeta } from "@/features/recurring/actions";
import { rowToDraft } from "./mappers";
import { EMPTY_STRUCTURE, allSections, parseStructure } from "./structure";

const MONTHS: Record<RecurringInterval, number> = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12 };
const PLACEHOLDER: Record<RecurringInterval, string> = { MONTHLY: "{monat}", QUARTERLY: "{quartal}", YEARLY: "{jahr}" };

/**
 * Wiederkehrender Abschnitt eines Angebots (takt monatlich oder jaehrlich) → Abo-Vorlage für wiederkehrende Rechnungen.
 * Die Menge je Rechnung folgt dem Rhythmus: 200 € pro Monat, quartalsweise = 3 Monate × 200 €. Der Zeitraum steht über
 * den Platzhalter in der Bezeichnung („Betreuung und Wartung ({quartal})“). Ob im Voraus abgerechnet wird, bestimmt der
 * Stichtag: er ist der Beginn des abgerechneten Zeitraums.
 */
export async function createRecurringFromQuote(
  quoteId: string,
  sectionKey: string,
  meta: RecurringMeta,
): Promise<ActionResult<{ id: string }>> {
  const quote = await db.document.findUnique({ where: { id: quoteId }, include: { items: { orderBy: { position: "asc" } } } });
  if (!quote || quote.type !== "QUOTE") return { ok: false, message: "Angebot nicht gefunden" };
  const sec = allSections(parseStructure(quote.structure)).find((s) => s.section.key === sectionKey)?.section;
  if (!sec?.cycle) return { ok: false, message: "Dieser Abschnitt ist kein wiederkehrender Betrag" };
  const items = quote.items.filter((it) => it.section === sectionKey);
  if (items.length === 0) return { ok: false, message: "Der Abschnitt hat keine Positionen" };

  const months = MONTHS[meta.interval];
  if (sec.cycle === "YEAR" && meta.interval !== "YEARLY")
    return { ok: false, message: "Ein Jahresbetrag lässt sich nur jährlich abrechnen" };
  const qty = sec.cycle === "MONTH" ? months : 1;

  const draft = rowToDraft({ ...quote, items });
  draft.type = "INVOICE";
  draft.validUntil = "";
  // Von der Gliederung bleibt nur die Anrede
  draft.structure = draft.structure?.salutation.trim() ? { ...EMPTY_STRUCTURE, salutation: draft.structure.salutation } : null;
  draft.salesOrderReference = quote.number ?? "";
  draft.subject = [quote.subject, sec.title].filter(Boolean).join(": ");
  draft.items = draft.items.map((it) => ({
    ...it,
    title: `${it.title} (${PLACEHOLDER[meta.interval]})`,
    quantity: String(qty),
    unitCode: sec.cycle === "MONTH" ? "MON" : "ANN",
    estimate: false,
    quantityMax: "",
    section: "",
  }));
  return createRecurringFromDraft(draft, meta);
}
