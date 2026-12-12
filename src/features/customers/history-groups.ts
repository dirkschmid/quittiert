import type { DocumentStatusValue } from "@/features/documents/types";

/**
 * Dokumente der Kundenseite nach Stand statt stur nach Datum (DESIGN_PRINCIPLES §5): „Braucht dich“ (Entwürfe,
 * offene und überfällige Rechnungen, Angebote ohne Antwort), „Läuft“ (angenommene Angebote) und „Erledigt“
 * (bezahlt, abgelehnt, storniert), Erledigtes zuletzt und eingeklappt. Ersetzte Fassungen eines Angebots stehen nicht
 * als eigene Zeile da, sondern als Zahl an der aktuellen Fassung; die Kette zeigt das Angebot selbst.
 */
export type HistoryDocInput = {
  id: string;
  type: "QUOTE" | "INVOICE" | "CANCELLATION";
  /** Status, wie er angezeigt wird (überfällig schon berechnet) */
  status: DocumentStatusValue;
  number: string | null;
  subject: string | null;
  issueDate: string;
  dueDate: string | null;
  validUntil: string | null;
  gross: number;
  project: string | null;
  supersedesId: string | null;
};

export type HistoryRow = HistoryDocInput & { olderVersions: number };
export type HistoryGroupKey = "todo" | "running" | "done";
export type HistoryGroup = { key: HistoryGroupKey; rows: HistoryRow[]; hidden: number };

/** Erledigtes zeigt höchstens so viele Zeilen; der Rest steht unter „Alle Rechnungen“ und „Alle Angebote“ */
export const DONE_LIMIT = 15;

function groupOf(d: HistoryDocInput): HistoryGroupKey {
  if (d.status === "DRAFT") return "todo";
  if (d.type === "INVOICE" && (d.status === "OPEN" || d.status === "OVERDUE" || d.status === "PARTIALLY_PAID")) return "todo";
  if (d.type === "QUOTE" && d.status === "OPEN") return "todo";
  if (d.type === "QUOTE" && d.status === "ACCEPTED") return "running";
  return "done";
}

export function groupHistory(docs: HistoryDocInput[]): HistoryGroup[] {
  const byId = new Map(docs.map((d) => [d.id, d]));
  // Ältere Fassungen: der Kette über supersedesId folgen (mit Schutz gegen Schleifen)
  const older = (d: HistoryDocInput) => {
    let n = 0;
    const seen = new Set([d.id]);
    for (let prev = d.supersedesId; prev && byId.has(prev) && !seen.has(prev); prev = byId.get(prev)!.supersedesId) {
      seen.add(prev);
      n++;
    }
    return n;
  };
  const rows: HistoryRow[] = docs.filter((d) => d.status !== "SUPERSEDED").map((d) => ({ ...d, olderVersions: older(d) }));
  const newest = (a: HistoryRow, b: HistoryRow) => b.issueDate.localeCompare(a.issueDate);
  const todo = rows.filter((r) => groupOf(r) === "todo").sort((a, b) => Number(b.status === "OVERDUE") - Number(a.status === "OVERDUE") || newest(a, b));
  const running = rows.filter((r) => groupOf(r) === "running").sort(newest);
  const done = rows.filter((r) => groupOf(r) === "done").sort(newest);
  return [
    { key: "todo" as const, rows: todo, hidden: 0 },
    { key: "running" as const, rows: running, hidden: 0 },
    { key: "done" as const, rows: done.slice(0, DONE_LIMIT), hidden: Math.max(0, done.length - DONE_LIMIT) },
  ].filter((g) => g.rows.length > 0);
}
