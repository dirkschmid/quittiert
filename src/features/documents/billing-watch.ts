import "server-only";
import { db } from "@/lib/db";
import { isOrdered, parseAcceptedOptions } from "./accepted-options";
import { sectionProgress, watchTone, type WatchTone } from "./billing-progress";
import { rowToDraft, type DocumentRow } from "./mappers";
import { allSections } from "./structure";

export type ProjectWatch = {
  quoteId: string;
  number: string | null;
  title: string;
  customer: string;
  /** Zugeordnetes Projekt: Dann führt der Titel auf die Projektseite, wo dieselben Kontingente stehen */
  project: { id: string; name: string } | null;
  /** Aufwand-Abschnitte mit Kontingent: abgerechnet gegen geplant (Stunden oder Tage) */
  sections: { key: string; title: string; unit: "HUR" | "DAY"; planned: number; billed: number; tone: WatchTone; tracked: number; trackedTone: WatchTone }[];
  /** Offene, abrechenbare Zeiten des Kunden in Minuten (alle Monate) */
  openMinutes: number;
  /** Höchster Stand eines Abschnitts (Sortierung, Ampel der Karte) */
  tone: WatchTone;
};

/**
 * Abrechnungs-Wächter: laufende Angebote mit Aufwand-Kontingent (angenommen oder schon teilweise abgerechnet).
 * Fertig abgerechnete ohne offene Zeiten fallen weg; überschrittene bleiben sichtbar.
 */
export async function getBillingWatch(limit = 6): Promise<ProjectWatch[]> {
  const quotes = await db.document.findMany({
    where: {
      type: "QUOTE",
      structure: { not: null },
      OR: [{ status: "ACCEPTED" }, { derivedDocuments: { some: { type: "INVOICE", status: { not: "CANCELLED" } } } }],
      NOT: { status: { in: ["DRAFT", "REJECTED", "CANCELLED", "SUPERSEDED"] } },
    },
    include: {
      items: { orderBy: { position: "asc" } },
      project: { select: { id: true, name: true } },
      derivedDocuments: { where: { type: "INVOICE", status: { not: "CANCELLED" } }, select: { items: { select: { section: true, quantity: true, unitCode: true, lineNet: true } } } },
    },
    orderBy: { issueDate: "desc" },
  });
  if (!quotes.length) return [];
  const customerIds = [...new Set(quotes.map((q) => q.customerId).filter((c): c is string => !!c))];
  const open = await db.timeEntry.groupBy({ by: ["customerId"], where: { customerId: { in: customerIds }, billable: true, invoiced: false }, _sum: { durationMinutes: true } });
  const openBy = new Map(open.map((o) => [o.customerId, o._sum.durationMinutes ?? 0]));
  // Erfasst je Abschnitt (Zeiten mit Abschnitt im Angebot): dieselbe Anzeige wie auf der Projektseite (Entscheidung E6)
  const tracked = await db.timeEntry.groupBy({ by: ["quoteId", "quoteSection"], where: { quoteId: { in: quotes.map((q) => q.id) } }, _sum: { durationMinutes: true } });
  const trackedOf = (quoteId: string, key: string, unit: "HUR" | "DAY") => {
    const hours = (tracked.find((t) => t.quoteId === quoteId && t.quoteSection === key)?._sum.durationMinutes ?? 0) / 60;
    return Math.round((unit === "DAY" ? hours / 8 : hours) * 100) / 100;
  };

  const rank: Record<WatchTone, number> = { over: 2, near: 1, ok: 0 };
  const out: ProjectWatch[] = [];
  for (const q of quotes) {
    const draft = rowToDraft(q as unknown as DocumentRow);
    if (!draft.structure) continue;
    const progress = sectionProgress(
      draft.structure,
      draft.items,
      q.derivedDocuments.map((inv) => ({ lines: inv.items.map((i) => ({ section: i.section ?? "", quantity: i.quantity.toNumber(), unitCode: i.unitCode, net: i.lineNet.toNumber() })) })),
    );
    const sections = allSections(draft.structure)
      .map(({ section }) => ({ section, p: progress.get(section.key) }))
      // Wie auf der Projektseite: laufende Kosten und nicht beauftragte Optionen zählen nicht ins Kontingent
      .filter(({ section, p }) => p?.unit && p.planned > 0 && !section.cycle && isOrdered(section, parseAcceptedOptions(q.acceptedOptions)))
      .map(({ section, p }) => {
        const done = trackedOf(q.id, section.key, p!.unit!);
        return { key: section.key, title: section.title || section.key, unit: p!.unit!, planned: p!.planned, billed: p!.billed, tone: watchTone(p!.billed, p!.planned), tracked: done, trackedTone: watchTone(Math.max(done, p!.billed), p!.planned) };
      });
    if (!sections.length) continue;
    const openMinutes = q.customerId ? (openBy.get(q.customerId) ?? 0) : 0;
    const finished = sections.every((s) => s.billed >= s.planned) && openMinutes === 0 && sections.every((s) => s.tone !== "over");
    if (finished) continue;
    const tone = sections.reduce<WatchTone>((t, s) => (rank[s.trackedTone] > rank[t] ? s.trackedTone : t), "ok");
    out.push({ quoteId: q.id, number: q.number, title: q.subject || q.buyerName || "Angebot", customer: q.buyerName ?? "", project: q.project, sections, openMinutes, tone });
  }
  return out.sort((a, b) => rank[b.tone] - rank[a.tone]).slice(0, limit);
}
