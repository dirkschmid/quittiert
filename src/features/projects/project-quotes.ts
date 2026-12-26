import "server-only";
import { db } from "@/lib/db";
import { todayInput } from "@/lib/dates";
import { planStatus } from "@/features/documents/payment-plan";
import { rowToDraft, type DocumentRow } from "@/features/documents/mappers";
import { allSections } from "@/features/documents/structure";
import { sectionHourlyRate, sectionProgress, watchTone, type WatchTone } from "@/features/documents/billing-progress";
import { isOrdered, parseAcceptedOptions } from "@/features/documents/accepted-options";

/** Ein Tag im Angebot zählt für das Stundenbudget mit 8 Stunden (wie beim Umrechnen in der Teilabrechnung). */
export const HOURS_PER_DAY = 8;

export type QuoteSectionState = {
  key: string;
  title: string;
  unit: "HUR" | "DAY";
  planned: number;
  billed: number;
  tone: WatchTone;
  /** Auf diesen Abschnitt erfasste Zeit in der Einheit des Abschnitts (Stufe 3), abgerechnet oder nicht */
  tracked: number;
  trackedTone: WatchTone;
  /** Richtwert: angeboten ist die Obergrenze, nicht verbindlich */
  estimate: boolean;
  /** Beauftragte Option: zählt wie ein fester Abschnitt, im Kundendokument als solche gekennzeichnet */
  option: boolean;
  /** Stundensatz laut Angebot (Tagessatz ÷ 8), Vorgabe beim Erfassen */
  rate: number | null;
};

export type ProjectQuote = {
  id: string;
  number: string | null;
  title: string;
  status: string;
  /** Angebotsdatum (JJJJ-MM-TT) für die Kundenübersicht */
  issueDate: string;
  /** Angenommen oder schon (teilweise) abgerechnet: Erst dann zählt das Angebot als Budget */
  binding: boolean;
  /** Kontingente der Aufwand-Abschnitte (ohne laufende Kosten) mit Abrechnungsstand */
  sections: QuoteSectionState[];
  budget: { type: "HOURS" | "AMOUNT"; value: number } | null;
  /** Abschläge zum Angebot: Stand („2 von 3 Abschlägen gestellt“) und fällige laut Zahlungsplan; null = ohne Plan und ohne Abschläge */
  plan: { text: string; due: number; done: boolean; planned: boolean } | null;
  /** Abschnitte, deren Zeit nicht ins Stundenbudget zählt: Tagessätze (wenn das Angebot auch Stunden hat) und Pauschalen */
  outsideBudget: string[];
  /** Pauschal-Abschnitte (ohne Optionen): Zeit darauf ist wählbar, aber immer intern */
  flatSections: { key: string; title: string }[];
};

/**
 * Angebote, die einem Projekt zugeordnet sind und noch gelten (festgeschrieben, nicht abgelehnt, storniert oder
 * ersetzt), je Projekt. Das Budget eines Angebots: Stunden aus den Aufwand-Abschnitten (Tage × 8), sonst das Netto
 * der Angebotssumme. Ersetzte Fassungen fallen heraus, damit nur die angenommene Fassung zählt.
 */
export async function quotesByProject(projectIds: string[]): Promise<Map<string, ProjectQuote[]>> {
  const out = new Map<string, ProjectQuote[]>();
  if (projectIds.length === 0) return out;
  const quotes = await db.document.findMany({
    where: { type: "QUOTE", projectId: { in: projectIds }, finalizedAt: { not: null }, status: { notIn: ["DRAFT", "REJECTED", "CANCELLED", "SUPERSEDED"] } },
    include: {
      items: { orderBy: { position: "asc" } },
      derivedDocuments: { where: { type: "INVOICE", status: { not: "CANCELLED" } }, select: { installmentKind: true, installmentNo: true, finalizedAt: true, items: { select: { section: true, quantity: true, unitCode: true, lineNet: true } } } },
    },
    orderBy: { issueDate: "desc" },
  });
  const tracked = quotes.length
    ? await db.timeEntry.groupBy({ by: ["quoteId", "quoteSection"], where: { quoteId: { in: quotes.map((q) => q.id) } }, _sum: { durationMinutes: true } })
    : [];
  const minutesOf = (quoteId: string, key: string) => tracked.find((t) => t.quoteId === quoteId && t.quoteSection === key)?._sum.durationMinutes ?? 0;
  for (const q of quotes) {
    const draft = rowToDraft(q as unknown as DocumentRow);
    const invoices = q.derivedDocuments.map((inv) => ({ lines: inv.items.map((i) => ({ section: i.section ?? "", quantity: i.quantity.toNumber(), unitCode: i.unitCode, net: i.lineNet.toNumber() })) }));
    const progress = draft.structure ? sectionProgress(draft.structure, draft.items, invoices) : new Map();
    // Optionen zählen erst, wenn der Kunde sie beauftragt hat (Document.acceptedOptions)
    const accepted = parseAcceptedOptions(q.acceptedOptions);
    const sections: QuoteSectionState[] = draft.structure
      ? allSections(draft.structure)
          .filter(({ section }) => !section.cycle && isOrdered(section, accepted))
          .map(({ section }) => ({ section, p: progress.get(section.key) }))
          .filter(({ p }) => p?.unit && p.planned > 0)
          .map(({ section, p }) => {
            const hours = minutesOf(q.id, section.key) / 60;
            const done = Math.round((p!.unit === "DAY" ? hours / HOURS_PER_DAY : hours) * 100) / 100;
            return { key: section.key, title: section.title || section.key, unit: p!.unit as "HUR" | "DAY", planned: p!.planned, billed: p!.billed, tone: watchTone(p!.billed, p!.planned), tracked: done, trackedTone: watchTone(done, p!.planned), estimate: section.estimate, option: section.option, rate: sectionHourlyRate(draft.items, section.key) };
          })
      : [];
    // Stundenbudget aus den Stunden-Abschnitten. Tagessätze (etwa ein Einsatz vor Ort) zählen nur, wenn das Angebot gar
    // keine Stunden hat; sonst würden Tage × 8 das Stundenbudget aufblähen. Sie behalten ihr eigenes Kontingent in Tagen.
    const plannedOf = (unit: "HUR" | "DAY") => sections.filter((x) => x.unit === unit).reduce((s, x) => s + x.planned, 0);
    const hourPlanned = plannedOf("HUR");
    const hours = hourPlanned > 0 ? hourPlanned : plannedOf("DAY") * HOURS_PER_DAY;
    const flatSections = draft.structure
      ? allSections(draft.structure)
          .filter(({ section }) => !section.cycle && isOrdered(section, accepted) && progress.get(section.key)?.flat)
          .map(({ section }) => ({ key: section.key, title: section.title || section.key }))
      : [];
    const outsideBudget = [...(hourPlanned > 0 ? sections.filter((x) => x.unit === "DAY").map((x) => x.key) : []), ...flatSections.map((x) => x.key)];
    const net = q.netTotal.toNumber();
    const binding = q.status === "ACCEPTED" || q.derivedDocuments.length > 0;
    const budget = !binding ? null : hours > 0 ? { type: "HOURS" as const, value: hours } : net > 0 ? { type: "AMOUNT" as const, value: net } : null;
    const list = out.get(q.projectId!) ?? [];
    const paymentPlan = draft.structure?.paymentPlan;
    const plan = paymentPlan || q.derivedDocuments.some((d) => d.installmentKind) ? { ...planStatus(paymentPlan ?? null, q.derivedDocuments.map((d) => ({ installmentKind: d.installmentKind, installmentNo: d.installmentNo, finalized: !!d.finalizedAt })), todayInput()), planned: !!paymentPlan } : null;
    list.push({ id: q.id, number: q.number, title: q.subject || q.number || "Angebot", status: q.status, issueDate: q.issueDate.toISOString().slice(0, 10), binding, sections, budget, outsideBudget, flatSections, plan });
    out.set(q.projectId!, list);
  }
  return out;
}

/**
 * Budget aus den verbindlichen Angeboten eines Projekts. Mehrere Angebote (etwa ein Nachtrag) zählen zusammen, solange
 * sie dieselbe Art haben; sonst gilt das jüngste.
 */
export function budgetFromQuotes(quotes: ProjectQuote[]): { type: "HOURS" | "AMOUNT"; value: number; numbers: string[]; outside: Set<string> } | null {
  const binding = quotes.filter((q) => q.budget);
  if (binding.length === 0) return null;
  const type = binding[0].budget!.type;
  const same = binding.filter((q) => q.budget!.type === type);
  return { type, value: Math.round(same.reduce((s, q) => s + q.budget!.value, 0) * 100) / 100, numbers: same.map((q) => q.number ?? "Angebot"), outside: new Set(same.flatMap((q) => q.outsideBudget.map((k) => `${q.id}|${k}`))) };
}
