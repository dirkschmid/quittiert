import { describe, expect, it } from "vitest";
import { DONE_LIMIT, groupHistory, type HistoryDocInput } from "../history-groups";

const doc = (id: string, over: Partial<HistoryDocInput> = {}): HistoryDocInput => ({
  id,
  type: "QUOTE",
  status: "OPEN",
  number: id,
  subject: null,
  issueDate: "2026-12-01",
  dueDate: null,
  validUntil: null,
  gross: 100,
  project: null,
  supersedesId: null,
  ...over,
});

describe("Kundenseite nach Stand", () => {
  it("fasst ersetzte Fassungen an der aktuellen zusammen", () => {
    const groups = groupHistory([
      doc("v1", { status: "SUPERSEDED", issueDate: "2026-09-01" }),
      doc("v2", { status: "SUPERSEDED", supersedesId: "v1", issueDate: "2026-10-01" }),
      doc("v3", { status: "ACCEPTED", supersedesId: "v2", issueDate: "2026-11-01" }),
    ]);
    expect(groups.map((g) => [g.key, g.rows.map((r) => [r.id, r.olderVersions])])).toEqual([["running", [["v3", 2]]]]);
  });

  it("Offenes zuerst, darin Überfälliges oben, Erledigtes begrenzt", () => {
    const groups = groupHistory([
      doc("neu", { type: "INVOICE", status: "OPEN", issueDate: "2026-12-10" }),
      doc("alt", { type: "INVOICE", status: "OVERDUE", issueDate: "2026-10-01" }),
      doc("entwurf", { status: "DRAFT", number: null }),
      doc("abgelehnt", { status: "REJECTED" }),
      ...Array.from({ length: DONE_LIMIT + 2 }, (_, i) => doc(`bezahlt-${i}`, { type: "INVOICE", status: "PAID" })),
    ]);
    expect(groups[0].rows.map((r) => r.id)).toEqual(["alt", "neu", "entwurf"]);
    expect(groups[1]).toMatchObject({ key: "done", hidden: 3 });
    expect(groups[1].rows).toHaveLength(DONE_LIMIT);
  });
});
