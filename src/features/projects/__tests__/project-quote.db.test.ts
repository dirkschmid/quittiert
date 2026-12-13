import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { createProjectFromQuote, setDocumentProject } from "../document-link-actions";
import { listProjects } from "../queries";
import { quotesByProject } from "../project-quotes";
import { createTimeEntry } from "@/features/time/actions";
import { openTimeForQuote } from "@/features/documents/billing-actions";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/**
 * Projekt und Angebot: Die Zuordnung geht auch nach dem Festschreiben (nicht im GoBD-Trigger), das Budget kommt aus dem
 * angenommenen Angebot statt aus dem Projekt, und eine zugeordnete Rechnung zählt beim Projekt ganz, aber nicht doppelt.
 */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();

describe("Projekt und Angebot", () => {
  it("ordnet ein festgeschriebenes Angebot zu, Budget und Berechnetes kommen von dort", async () => {
    const c = await db.customer.create({ data: { customerNumber: `PQ-${RUN}`, companyName: `Projektangebot ${RUN}` } });
    const other = await db.customer.create({ data: { customerNumber: `PQX-${RUN}`, companyName: `Anderer ${RUN}` } });
    const project = await db.project.create({ data: { customerId: c.id, name: `Portal ${RUN}`, budgetType: "AMOUNT", budget: 999 } });
    const foreign = await db.project.create({ data: { customerId: other.id, name: `Fremd ${RUN}` } });

    // Angebot mit zwei Stundenabschnitten (10 h und 2 Tage = 16 h), angenommen und festgeschrieben
    const structure = JSON.stringify({
      salutation: "",
      parts: [{ key: "A", title: "", summary: "", period: "", description: "", sections: [{ key: "A1", title: "Konzept" }, { key: "A2", title: "Umsetzung" }, { key: "A3", title: "Gestaltung", mode: "flat" }] }],
      costNotes: [],
      conditions: [],
      notIncluded: [],
      notIncludedIntro: "",
    });
    const quote = await db.document.create({
      data: {
        type: "QUOTE",
        status: "ACCEPTED",
        customerId: c.id,
        buyerName: "x",
        netTotal: 2600,
        taxTotal: 0,
        grossTotal: 2600,
        structure,
        items: {
          create: [
            { position: 1, title: "Konzept", quantity: 10, unitCode: "HUR", unitPrice: 100, taxRate: 0, taxCategory: "S", lineNet: 1000, section: "A1" },
            { position: 2, title: "Umsetzung", quantity: 2, unitCode: "DAY", unitPrice: 800, taxRate: 0, taxCategory: "S", lineNet: 1600, section: "A2" },
            { position: 3, title: "Gestaltung", quantity: 1, unitCode: "LS", unitPrice: 500, taxRate: 0, taxCategory: "S", lineNet: 500, section: "A3" },
          ],
        },
      },
    });
    await db.document.update({ where: { id: quote.id }, data: { number: `PQ-A-${RUN}`, finalizedAt: new Date() } });
    // Festpreis-Rechnung aus dem Angebot, ohne Zeiten
    const invoice = await db.document.create({
      data: { type: "INVOICE", status: "OPEN", number: `PQ-R-${RUN}`, finalizedAt: new Date(), customerId: c.id, buyerName: "x", sourceDocumentId: quote.id, netTotal: 500, taxTotal: 0, grossTotal: 500 },
    });

    expect((await setDocumentProject(quote.id, foreign.id)).ok).toBe(false);
    expect((await setDocumentProject(quote.id, project.id)).ok).toBe(true);

    expect((await db.document.findUnique({ where: { id: invoice.id } }))?.projectId).toBe(project.id);
    const row = (await listProjects(c.id)).find((p) => p.id === project.id)!;
    expect(row.budgetType).toBe("HOURS");
    // 10 h aus A1; die 2 Tage aus A2 zählen nicht als 16 h ins Stundenbudget, sie haben ihr eigenes Kontingent
    expect(row.budget).toBe(10);
    expect(row.budgetFrom).toEqual([`PQ-A-${RUN}`]);
    expect(row.ownBudget).toEqual({ type: "AMOUNT", value: 999 });

    // Rechnung zugeordnet und zugleich mit Zeiten des Projekts: zählt einmal ganz, nicht zusätzlich anteilig
    await db.timeEntry.create({ data: { customerId: c.id, projectId: project.id, description: "Arbeit", date: new Date(), durationMinutes: 120, hourlyRate: 100, invoiced: true, invoiceId: invoice.id } });
    expect((await listProjects(c.id)).find((p) => p.id === project.id)!.invoicedNet).toBe(500);

    // Stufe 3: Zeit auf einen Abschnitt erfassen; ein Abschnitt, den das Angebot nicht hat, fällt weg
    const day = new Date().toISOString().slice(0, 10);
    // Projekt mit eigenem Satz: Auf einem Abschnitt gilt trotzdem der Satz aus dem Angebot
    await db.project.update({ where: { id: project.id }, data: { hourlyRate: 70 } });
    const base = { customerId: c.id, projectId: project.id, date: day, durationMinutes: 180, description: "Konzept" };
    const ok = await createTimeEntry({ ...base, quoteId: quote.id, quoteSection: "A1" });
    const unknown = await createTimeEntry({ ...base, quoteId: quote.id, quoteSection: "Z9" });
    const foreignQuote = await createTimeEntry({ ...base, projectId: null, quoteId: quote.id, quoteSection: "A1" });
    const [a, b, f] = await Promise.all([ok, unknown, foreignQuote].map((r) => db.timeEntry.findUniqueOrThrow({ where: { id: r.ok ? r.data!.id : "" } })));
    expect([a.quoteSection, b.quoteSection, f.quoteSection]).toEqual(["A1", null, null]);
    // Satz: A1 Stundenpreis 100, ohne gültigen Abschnitt der Satz des Projekts, A2 Tagessatz 800 ÷ 8
    expect([a.hourlyRate.toNumber(), b.hourlyRate.toNumber()]).toEqual([100, 70]);
    const daily = await createTimeEntry({ ...base, quoteId: quote.id, quoteSection: "A2" });
    expect((await db.timeEntry.findUniqueOrThrow({ where: { id: daily.ok ? daily.data!.id : "" } })).hourlyRate.toNumber()).toBe(100);
    expect((await quotesByProject([project.id])).get(project.id)![0].sections.map((s) => s.rate)).toEqual([100, 100]);
    // Pauschale A3: wählbar, aber immer intern, auch wenn „abrechenbar“ mitkommt (Stoppuhr), und außerhalb des Stundenbudgets
    const pq = (await quotesByProject([project.id])).get(project.id)![0];
    expect(pq.flatSections.map((x) => x.key)).toEqual(["A3"]);
    expect(pq.outsideBudget).toEqual(["A2", "A3"]);
    const flatEntry = await createTimeEntry({ ...base, quoteId: quote.id, quoteSection: "A3", billable: true });
    expect((await db.timeEntry.findUniqueOrThrow({ where: { id: flatEntry.ok ? flatEntry.data!.id : "" } })).billable).toBe(false);

    // Verbraucht gegen das Stundenbudget: alles außer Tagessatz A2 und Pauschale A3 (2 + 3 + 3 h), erfasst gesamt 14 h
    const after = (await listProjects(c.id)).find((p) => p.id === project.id)!;
    expect([after.used, after.minutes / 60]).toEqual([8, 14]);
    const a1 = (await quotesByProject([project.id])).get(project.id)![0].sections.find((s) => s.key === "A1")!;
    expect(a1).toMatchObject({ planned: 10, tracked: 3 });
    // Die Monatsabrechnung bekommt den Abschnitt zur Vorbelegung
    const open = await openTimeForQuote(quote.id, day.slice(0, 7));
    expect(open.ok && open.data!.entries.find((e) => e.id === a.id)?.section).toBe("A1");
  });

  it("legt aus einem Angebot ein Projekt an und ordnet es zu", async () => {
    const c = await db.customer.create({ data: { customerNumber: `PN-${RUN}`, companyName: `Neues Projekt ${RUN}` } });
    const quote = await db.document.create({ data: { type: "QUOTE", status: "OPEN", number: `PN-A-${RUN}`, finalizedAt: new Date(), customerId: c.id, buyerName: "x", subject: `Relaunch ${RUN}`, netTotal: 0, taxTotal: 0, grossTotal: 0 } });
    const r = await createProjectFromQuote(quote.id);
    if (!r.ok || !r.data) throw new Error(r.message);
    const project = await db.project.findUnique({ where: { id: r.data.id } });
    expect(project?.name).toBe(`Relaunch ${RUN}`);
    expect((await db.document.findUnique({ where: { id: quote.id } }))?.projectId).toBe(project?.id);
  });
});
