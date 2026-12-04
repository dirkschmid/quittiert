/**
 * Angebote in mehreren Fassungen: Eine neue Fassung ersetzt ein älteres Angebot. Das ältere bekommt den Status
 * „Ersetzt“ (SUPERSEDED) und zählt weder als offen noch in die Annahmequote. Inhalt, Nummer und Archiv des älteren
 * Angebots bleiben unverändert (GoBD); nur Status und Verweis ändern sich. Rein und testbar, ohne Datenbank.
 */

/** Angebote mit diesen Status lassen sich durch eine neue Fassung ersetzen. Angenommene nicht: Da gilt der Auftrag. */
export const REPLACEABLE_STATUSES = ["OPEN", "REJECTED"] as const;

export function canBeReplaced(q: { type: string; status: string; hasSuccessor: boolean }): boolean {
  return q.type === "QUOTE" && (REPLACEABLE_STATUSES as readonly string[]).includes(q.status) && !q.hasSuccessor;
}

/** Status nach „Verknüpfung lösen“: mit gespeichertem Absagegrund wieder abgelehnt, sonst wieder gesendet. */
export function statusAfterUnlink(rejectionReason: string | null): "OPEN" | "REJECTED" {
  return rejectionReason ? "REJECTED" : "OPEN";
}

export type RevisionQuote = {
  id: string;
  type: string;
  status: string;
  customerId: string | null;
  buyerName: string | null;
  issueDate: Date | string;
  /** ersetzt selbst schon ein Angebot */
  supersedesId: string | null;
};

const day = (d: Date | string) => (typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10));
const name = (s: string | null) => (s ?? "").trim().toLowerCase();

/** Gleicher Kunde: über die Kundenkarte, ohne Kundenkarte über den Namen des Empfängers. */
export function sameCustomer(a: Pick<RevisionQuote, "customerId" | "buyerName">, b: Pick<RevisionQuote, "customerId" | "buyerName">): boolean {
  if (a.customerId || b.customerId) return a.customerId === b.customerId;
  return !!name(a.buyerName) && name(a.buyerName) === name(b.buyerName);
}

/**
 * Warum `next` das Angebot `old` nicht ersetzen kann, oder null, wenn es geht. `ancestors` sind die Fassungen, die
 * `old` selbst schon ersetzt (gegen Kreise).
 */
export function revisionProblem(old: RevisionQuote, next: RevisionQuote, ancestors: ReadonlySet<string> = new Set()): string | null {
  if (old.id === next.id) return "Ein Angebot kann sich nicht selbst ersetzen.";
  if (old.type !== "QUOTE" || next.type !== "QUOTE") return "Nur Angebote lassen sich als Fassungen verknüpfen.";
  if (next.status === "DRAFT") return "Die neue Fassung ist noch ein Entwurf. Sie ersetzt das Angebot, sobald du sie festschreibst.";
  if (next.supersedesId) return "Das gewählte Angebot ersetzt schon ein anderes.";
  if (ancestors.has(next.id)) return "Das gewählte Angebot ist eine ältere Fassung dieses Angebots.";
  if (!sameCustomer(old, next)) return "Die neue Fassung muss an denselben Kunden gehen.";
  if (day(next.issueDate) < day(old.issueDate)) return "Die neue Fassung muss gleich alt oder neuer sein.";
  return null;
}

/** Angebote, die `old` als neue Fassung ersetzen können, neueste zuerst. */
export function revisionCandidates<T extends RevisionQuote>(old: RevisionQuote, quotes: T[], ancestors: ReadonlySet<string> = new Set()): T[] {
  return quotes.filter((q) => revisionProblem(old, q, ancestors) === null).sort((a, b) => day(b.issueDate).localeCompare(day(a.issueDate)));
}
