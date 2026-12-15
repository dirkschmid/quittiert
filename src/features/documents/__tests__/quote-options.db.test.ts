import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { quotesByProject } from "@/features/projects/project-quotes";
import { buildStatusReport, statusText } from "@/features/projects/status-report";
import { convertQuoteToInvoice } from "../actions";
import { getBillingWatch } from "../billing-watch";
import { acceptQuoteWithOptions, setQuoteOptions } from "../quote-option-actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Beauftragte Optionen: zählen erst nach der Beauftragung, wie feste Abschnitte, mit Protokoll. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();

async function quote(tag: string, status: "OPEN" | "ACCEPTED") {
  const c = await db.customer.create({ data: { customerNumber: `QO-${tag}-${RUN}`, companyName: `Optionen ${tag} ${RUN}` } });
  const project = await db.project.create({ data: { customerId: c.id, name: `Projekt ${tag} ${RUN}` } });
  const structure = JSON.stringify({
    salutation: "", costNotes: [], conditions: [], notIncluded: [], notIncludedIntro: "",
    parts: [{ key: "A", title: "", summary: "", period: "", description: "", sections: [
      { key: "A1", title: "Konzept" },
      { key: "A2", title: "Zusatzworkshop", option: true },
      { key: "A3", title: "Grundriss aufbereiten", option: true, mode: "flat" },
    ] }],
  });
  const q = await db.document.create({
    data: {
      type: "QUOTE", status, customerId: c.id, projectId: project.id, buyerName: c.companyName, netTotal: 1000, taxTotal: 0, grossTotal: 1000, structure,
      items: { create: [
        { position: 1, title: "Konzept", quantity: 10, unitCode: "HUR", unitPrice: 100, taxRate: 0, taxCategory: "S", lineNet: 1000, section: "A1" },
        { position: 2, title: "Zusatzworkshop", quantity: 6, unitCode: "HUR", unitPrice: 100, taxRate: 0, taxCategory: "S", lineNet: 600, section: "A2" },
        { position: 3, title: "Grundriss", quantity: 1, unitCode: "LS", unitPrice: 300, taxRate: 0, taxCategory: "S", lineNet: 300, section: "A3" },
      ] },
    },
  });
  await db.document.update({ where: { id: q.id }, data: { number: `QO-${tag}-${RUN}`, finalizedAt: new Date() } });
  return { quote: q, project };
}

describe("Optionen beauftragen", () => {
  it("zählen erst nach der Beauftragung: Budget, Dashboard, Pauschale, Protokoll, Kundendokument", async () => {
    const { quote: q, project } = await quote("A", "ACCEPTED");
    const before = (await quotesByProject([project.id])).get(project.id)![0];
    expect(before.sections.map((s) => s.key)).toEqual(["A1"]);
    expect(before.budget).toEqual({ type: "HOURS", value: 10 });

    // Unbekannte Kennungen und feste Abschnitte fallen weg
    expect((await setQuoteOptions(q.id, ["A2", "A3", "A1", "Z9"])).ok).toBe(true);
    expect((await db.document.findUniqueOrThrow({ where: { id: q.id } })).acceptedOptions).toBe("A2,A3");
    const after = (await quotesByProject([project.id])).get(project.id)![0];
    expect(after.sections.map((s) => [s.key, s.option])).toEqual([["A1", false], ["A2", true]]);
    expect(after.budget).toEqual({ type: "HOURS", value: 16 });
    // Pauschal-Option: wählbar beim Erfassen (intern), außerhalb des Stundenbudgets
    expect(after.flatSections.map((s) => s.key)).toEqual(["A3"]);
    expect(after.outsideBudget).toContain("A3");
    // Dashboard rechnet gleich
    expect((await getBillingWatch(100)).find((w) => w.quoteId === q.id)!.sections.map((s) => s.key)).toEqual(["A1", "A2"]);
    // Protokoll: je geänderter Option ein Eintrag
    const log = await db.changeLog.findMany({ where: { refId: q.id } });
    expect(log.flatMap((l) => JSON.parse(l.changes) as { label: string; to: string }[]).map((c) => `${c.label}: ${c.to}`)).toEqual(["Option A2 Zusatzworkshop: beauftragt", "Option A3 Grundriss aufbereiten: beauftragt"]);
    // Kundendokument nennt die beauftragte Option als solche
    expect(statusText(buildStatusReport({ project: "P", customer: "K", date: "2026-12-14", quotes: [after] }))).toContain("A2 Zusatzworkshop (Option, beauftragt)");

    // Wieder abwählen: zählt nicht mehr
    expect((await setQuoteOptions(q.id, [])).ok).toBe(true);
    expect((await quotesByProject([project.id])).get(project.id)![0].sections.map((s) => s.key)).toEqual(["A1"]);
  });

  it("beim Annehmen mit Optionen, und eine mit abgerechnete Option gilt als beauftragt", async () => {
    const { quote: open } = await quote("B", "OPEN");
    // Noch offen: beauftragen geht erst nach der Annahme
    expect((await setQuoteOptions(open.id, ["A2"])).ok).toBe(false);
    const res = await acceptQuoteWithOptions(open.id, ["A3"]);
    expect(res.ok, res.message).toBe(true);
    expect(await db.document.findUniqueOrThrow({ where: { id: open.id } })).toMatchObject({ status: "ACCEPTED", acceptedOptions: "A3" });

    const inv = await convertQuoteToInvoice(open.id, ["A1", "A2"]);
    expect(inv.ok, inv.message).toBe(true);
    expect((await db.document.findUniqueOrThrow({ where: { id: open.id } })).acceptedOptions).toBe("A2,A3");
    if (inv.ok) await db.document.delete({ where: { id: inv.data!.id } });
  });
});
