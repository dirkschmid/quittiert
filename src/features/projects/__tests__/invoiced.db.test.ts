import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { loadProjectDetail } from "../detail";
import { listProjects } from "../queries";

/**
 * Projektkarte und Projektseite zeigen dieselbe Zahl für „Berechnet“: das Netto der festgeschriebenen Rechnungen,
 * anteilig nach Minuten. Weicht es vom Wert der Zeiten ab (Nachlass, Pauschale), sagt die Projektseite das.
 */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();

describe("Berechnet je Projekt", () => {
  it("Anteil nach Minuten, Entwürfe zählen nicht, effektiver Satz über alle Stunden", async () => {
    const c = await db.customer.create({ data: { customerNumber: `PB-${RUN}`, companyName: `Projektgeld ${RUN}` } });
    const [a, b] = await Promise.all([
      db.project.create({ data: { customerId: c.id, name: `A ${RUN}` } }),
      db.project.create({ data: { customerId: c.id, name: `B ${RUN}` } }),
    ]);
    // Eine Rechnung für beide Projekte: 6 h zu je 100 € wären 600 €, berechnet wurden pauschal 300 € netto
    const inv = await db.document.create({
      data: { type: "INVOICE", status: "OPEN", number: `PB-${RUN}`, finalizedAt: new Date(), customerId: c.id, issueDate: new Date(), buyerName: "x", netTotal: 300, taxTotal: 57, grossTotal: 357 },
    });
    const draft = await db.document.create({ data: { type: "INVOICE", status: "DRAFT", customerId: c.id, issueDate: new Date(), buyerName: "x", netTotal: 999, taxTotal: 0, grossTotal: 999 } });
    const entry = (projectId: string, minutes: number, extra: object = {}) =>
      db.timeEntry.create({ data: { customerId: c.id, projectId, description: "Arbeit", date: new Date(), durationMinutes: minutes, hourlyRate: 100, ...extra } });
    await entry(a.id, 240, { invoiceId: inv.id, invoiced: true });
    await entry(b.id, 120, { invoiceId: inv.id, invoiced: true });
    await entry(a.id, 60, { billable: false });
    await entry(a.id, 60, { invoiceId: draft.id, invoiced: true });

    const rows = await listProjects(c.id);
    const pa = rows.find((p) => p.id === a.id)!;
    const pb = rows.find((p) => p.id === b.id)!;
    expect(pa.invoicedNet).toBe(200);
    expect(pb.invoicedNet).toBe(100);
    // 200 € auf 6 h (4 abgerechnet, 1 nicht abrechenbar, 1 im Entwurf)
    expect(pa.effectiveRate).toBeCloseTo(33.33, 2);

    const detail = (await loadProjectDetail(a.id))!;
    expect(detail.invoicedNet).toBe(200);
    expect(detail.invoicedEntryValue).toBe(400);
    expect(detail.effectiveRate).toBe(pa.effectiveRate);
  });
});
