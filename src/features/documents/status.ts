import type { DocumentKind, DocumentStatusValue } from "./types";

const endOfDay = (d: Date | string) => {
  const due = new Date(d);
  due.setHours(23, 59, 59, 999);
  return due;
};

/** Fällig und noch (teilweise) offen – unabhängig davon, wie der Status angezeigt wird. */
export function isOverdue(type: DocumentKind | string, status: DocumentStatusValue, dueDate: Date | string | null, now = new Date()): boolean {
  if (type !== "INVOICE" || !dueDate) return status === "OVERDUE";
  if (status === "OVERDUE") return true;
  return (status === "OPEN" || status === "PARTIALLY_PAID") && endOfDay(dueDate) < now;
}

/**
 * Angezeigter Status: offene Rechnungen mit überschrittener Fälligkeit gelten als überfällig.
 * Teilbezahlte Rechnungen bleiben „Teilbezahlt“ (Überfälligkeit separat über isOverdue()).
 * Gespeicherte Status bleiben unverändert (keine schreibenden Seiteneffekte beim Lesen).
 */
export function effectiveStatus(type: DocumentKind | string, status: DocumentStatusValue, dueDate: Date | string | null, now = new Date()): DocumentStatusValue {
  if (type === "INVOICE" && status === "OPEN" && isOverdue(type, status, dueDate, now)) return "OVERDUE";
  return status;
}

export const QUOTE_STATUS_OPTIONS: DocumentStatusValue[] = ["OPEN", "ACCEPTED", "REJECTED"];
export const INVOICE_STATUS_OPTIONS: DocumentStatusValue[] = ["OPEN", "PARTIALLY_PAID", "PAID", "OVERDUE"];

/** Braucht der Versand noch ein Häkchen? Nur solange das Dokument läuft: Bezahltes, Angenommenes oder Storniertes ist angekommen oder erledigt. */
export const isUndispatched = (status: string, finalizedAt: Date | null, dispatchedAt: Date | null) =>
  !!finalizedAt && !dispatchedAt && (status === "OPEN" || status === "PARTIALLY_PAID" || status === "OVERDUE");
