import { describe, expect, it } from "vitest";
import { groupRows } from "../groups";
import type { DocumentListRow } from "../queries";

const row = (o: Partial<DocumentListRow>): DocumentListRow =>
  ({
    id: "x", type: "INVOICE", number: "R-1", status: "OPEN", effectiveStatus: "OPEN", issueDate: "2026-10-01T00:00:00Z", dueDate: "2026-11-01T00:00:00Z",
    buyerName: "K", gross: 100, net: 84, paid: 0, open: 100, overdue: false, eInvoice: false, convertedTo: null, cancelledBy: null, cancels: null, ...o,
  }) as DocumentListRow;

describe("groupRows", () => {
  it("sortiert Rechnungen in Gruppen nach Dringlichkeit und lässt leere weg", () => {
    const g = groupRows("INVOICE", [
      row({ id: "paid", status: "PAID", open: 0 }),
      row({ id: "draft", status: "DRAFT", number: null, open: 0 }),
      row({ id: "late", overdue: true }),
      row({ id: "cx", status: "CANCELLED", open: 0 }),
      row({ id: "stornorechnung", type: "CANCELLATION", open: 0 }),
    ]);
    expect(g.map((x) => x.id)).toEqual(["overdue", "draft", "paid", "cancelled"]);
    expect(g[3].rows.map((r) => r.id)).toEqual(["cx", "stornorechnung"]);
  });

  it("summiert Überfällig und Offen über den Restbetrag, Entwürfe und Bezahltes brutto", () => {
    const g = groupRows("INVOICE", [
      row({ id: "a", overdue: true, gross: 5057.5, open: 3034.5, status: "PARTIALLY_PAID" }),
      row({ id: "b", overdue: true, gross: 1144.49, open: 1144.49 }),
      row({ id: "d", status: "DRAFT", gross: 2042.94, open: 0 }),
      row({ id: "p", status: "PAID", gross: 800, open: 0 }),
    ]);
    expect(Object.fromEntries(g.map((x) => [x.id, x.sum]))).toEqual({ overdue: 4178.99, draft: 2042.94, paid: 800 });
  });

  it("zeigt das Dringendste zuerst", () => {
    const g = groupRows("INVOICE", [
      row({ id: "spaet", dueDate: "2026-11-20T00:00:00Z" }),
      row({ id: "frueh", dueDate: "2026-11-16T00:00:00Z" }),
    ]);
    expect(g[0].rows.map((r) => r.id)).toEqual(["frueh", "spaet"]);
  });

  it("gruppiert Angebote nach Stand", () => {
    const g = groupRows("QUOTE", [
      row({ id: "o", type: "QUOTE", open: 0 }),
      row({ id: "a", type: "QUOTE", status: "ACCEPTED", open: 0 }),
      row({ id: "r", type: "QUOTE", status: "REJECTED", open: 0 }),
      row({ id: "s", type: "QUOTE", status: "SUPERSEDED", open: 0 }),
    ]);
    expect(g.map((x) => x.id)).toEqual(["open", "accepted", "rejected", "superseded"]);
    expect(g[2].sum).toBeNull();
    expect(g[3].sum).toBeNull();
  });
});
