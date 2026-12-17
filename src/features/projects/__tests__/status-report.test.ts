import { describe, expect, it } from "vitest";
import type { ProjectQuote } from "../project-quotes";
import { buildStatusReport, statusText } from "../status-report";

const quote = (over: Partial<ProjectQuote> = {}): ProjectQuote => ({
  id: "q1",
  number: "MD-A-1",
  title: "Portal",
  status: "ACCEPTED",
  issueDate: "2026-10-23",
  binding: true,
  budget: null,
  outsideBudget: [],
  flatSections: [],
  plan: null,
  sections: [
    { key: "A1", title: "Workshops", unit: "HUR", planned: 16, billed: 8, tone: "ok", tracked: 14, trackedTone: "near", estimate: false, option: false, rate: null },
    { key: "A2", title: "Nutzerflüsse", unit: "HUR", planned: 44, billed: 0, tone: "ok", tracked: 47, trackedTone: "over", estimate: false, option: false, rate: null },
    { key: "B1", title: "Prototyp", unit: "DAY", planned: 4, billed: 0, tone: "ok", tracked: 1.5, trackedTone: "ok", estimate: true, option: false, rate: null },
  ],
  ...over,
});

describe("Projektstand für den Kunden", () => {
  it("Rest je Abschnitt, Summe in Stunden mit Tagen zu 8 h, Überschreitung in Worten", () => {
    const r = buildStatusReport({ project: "Portal", customer: "Stadt", date: "2026-12-12", quotes: [quote(), quote({ id: "q2", binding: false })] });
    expect(r.quotes).toHaveLength(1);
    expect(r.quotes[0].rows.map((x) => [x.key, x.rest])).toEqual([
      ["A1", 2],
      ["A2", -3],
      ["B1", 2.5],
    ]);
    expect(r.total).toEqual({ offered: 92, tracked: 73, rest: 19 });
    const text = statusText(r);
    expect(text).toContain("A1 Workshops: 16 h angeboten, 14 h erfasst, noch 2 h");
    expect(text).toContain("A2 Nutzerflüsse: 44 h angeboten, 47 h erfasst, 3 h mehr als angeboten");
    expect(text).toContain("B1 Prototyp (Richtwert): 4 Tage angeboten, 1,5 Tage erfasst, noch 2,5 Tage");
    expect(text).toContain("Insgesamt: 92 h angeboten, 73 h erfasst, noch 19 h");
  });
});
