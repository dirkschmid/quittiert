import type { DocumentListRow } from "./queries";
import type { DocumentKind } from "./types";

export type GroupId = "overdue" | "open" | "draft" | "paid" | "cancelled" | "accepted" | "rejected" | "superseded";

export type RowGroup = {
  id: GroupId;
  rows: DocumentListRow[];
  /** Summe der Gruppe: bei Überfällig/Offen der Restbetrag, sonst brutto. Null, wo eine Summe nichts aussagt. */
  sum: number | null;
};

const ORDER: Record<DocumentKind, GroupId[]> = {
  INVOICE: ["overdue", "open", "draft", "paid", "cancelled"],
  QUOTE: ["open", "draft", "accepted", "rejected", "superseded"],
};

function groupOf(kind: DocumentKind, r: DocumentListRow): GroupId {
  if (kind === "INVOICE") {
    if (r.type === "CANCELLATION" || r.status === "CANCELLED") return "cancelled";
    if (r.status === "DRAFT") return "draft";
    if (r.overdue) return "overdue";
    return r.open > 0 ? "open" : "paid";
  }
  if (r.status === "DRAFT") return "draft";
  if (r.status === "ACCEPTED") return "accepted";
  if (r.status === "REJECTED") return "rejected";
  if (r.status === "SUPERSEDED") return "superseded";
  return "open";
}

const round = (n: number) => Math.round(n * 100) / 100;
const byDue = (a: DocumentListRow, b: DocumentListRow) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");

/**
 * Teilt die Liste nach Dringlichkeit auf. Leere Gruppen entfallen. Überfällig und Offen laufen nach Fälligkeit
 * (das Dringendste zuerst), der Rest behält die Reihenfolge der Abfrage (neueste zuerst).
 */
export function groupRows(kind: DocumentKind, rows: DocumentListRow[]): RowGroup[] {
  const buckets = new Map<GroupId, DocumentListRow[]>();
  for (const r of rows) {
    const id = groupOf(kind, r);
    buckets.set(id, [...(buckets.get(id) ?? []), r]);
  }
  return ORDER[kind]
    .filter((id) => buckets.has(id))
    .map((id) => {
      let list = buckets.get(id)!;
      if (id === "overdue" || id === "open") list = [...list].sort(byDue);
      const sum =
        kind === "INVOICE" && (id === "overdue" || id === "open")
          ? round(list.reduce((s, r) => s + r.open, 0))
          : id === "cancelled" || id === "rejected" || id === "superseded"
            ? null
            : round(list.reduce((s, r) => s + r.gross, 0));
      return { id, rows: list, sum };
    });
}
