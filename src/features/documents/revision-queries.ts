import "server-only";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { canBeReplaced, revisionCandidates } from "./revision";

/** Alle älteren Fassungen, die ein Angebot direkt oder über Zwischenfassungen ersetzt (gegen Kreise beim Verknüpfen). */
export async function revisionAncestors(id: string): Promise<Set<string>> {
  const seen = new Set<string>();
  let current = (await db.document.findUnique({ where: { id }, select: { supersedesId: true } }))?.supersedesId ?? null;
  while (current && !seen.has(current)) {
    seen.add(current);
    current = (await db.document.findUnique({ where: { id: current }, select: { supersedesId: true } }))?.supersedesId ?? null;
  }
  return seen;
}

type QuoteHead = { id: string; type: string; status: string; customerId: string | null; buyerName: string | null; issueDate: Date; supersedesId: string | null };

/**
 * Fassungen rund um ein Angebot für die Detailansicht: welches ältere es ersetzt, welche neuere es ersetzt, und
 * welche späteren Angebote desselben Kunden sich nachträglich als neue Fassung verknüpfen lassen.
 */
export async function quoteRevisionInfo(doc: QuoteHead) {
  const [supersedes, supersededBy] = await Promise.all([
    doc.supersedesId ? db.document.findUnique({ where: { id: doc.supersedesId }, select: { id: true, number: true, issueDate: true } }) : null,
    db.document.findUnique({ where: { supersedesId: doc.id }, select: { id: true, number: true, status: true, issueDate: true } }),
  ]);
  const replaceable = canBeReplaced({ type: doc.type, status: doc.status, hasSuccessor: !!supersededBy });
  let candidates: { id: string; number: string | null; status: string; issueDate: string; subject: string | null; gross: number }[] = [];
  if (replaceable) {
    const quotes = await db.document.findMany({
      where: { type: "QUOTE", status: { not: "DRAFT" }, supersedesId: null, id: { not: doc.id }, ...(doc.customerId ? { customerId: doc.customerId } : { customerId: null }) },
      select: { id: true, type: true, status: true, number: true, customerId: true, buyerName: true, issueDate: true, supersedesId: true, subject: true, grossTotal: true },
    });
    const ancestors = await revisionAncestors(doc.id);
    candidates = revisionCandidates(doc, quotes, ancestors).map((q) => ({ id: q.id, number: q.number, status: q.status, issueDate: toDateInput(q.issueDate), subject: q.subject, gross: q.grossTotal.toNumber() }));
  }
  return {
    supersedes: supersedes ? { id: supersedes.id, number: supersedes.number, issueDate: toDateInput(supersedes.issueDate) } : null,
    supersededBy: supersededBy ? { id: supersededBy.id, number: supersededBy.number, status: supersededBy.status, issueDate: toDateInput(supersededBy.issueDate) } : null,
    replaceable,
    candidates,
  };
}

export type QuoteRevisionInfo = Awaited<ReturnType<typeof quoteRevisionInfo>>;
