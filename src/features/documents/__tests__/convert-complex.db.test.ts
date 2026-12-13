import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { calculate } from "@/lib/calc";
import { assertTestDatabase } from "@/test/test-db";
import { listProjects } from "@/features/projects/queries";
import { convertQuoteToInvoice } from "../actions";
import { complexQuote } from "../complex-quote";
import { serializeStructure } from "../structure";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/**
 * Umwandeln des mehrteiligen Demo-Angebots (complex-quote.ts) mit allen Abschnittsarten. Ergänzt multipart- und
 * billing.db.test.ts um Tagessatz mit erfassten Zeiten, Option, laufende Kosten und das Projekt des Angebots.
 */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
const RATE = 100;
const drafts: string[] = [];
let quoteId = "";
let customerId = "";
let projectId = "";

beforeAll(async () => {
  const c = await db.customer.create({ data: { customerNumber: `CQ-${RUN}`, companyName: `Komplex ${RUN}` } });
  const p = await db.project.create({ data: { customerId: c.id, name: `Portal ${RUN}` } });
  const { structure, lines } = complexQuote(RATE);
  const calc = calculate(lines);
  const q = await db.document.create({
    data: {
      type: "QUOTE",
      status: "ACCEPTED",
      customerId: c.id,
      projectId: p.id,
      buyerName: c.companyName,
      structure: serializeStructure(structure),
      netTotal: calc.net,
      taxTotal: calc.tax,
      grossTotal: calc.gross,
      items: {
        create: lines.map((l, i) => ({ position: i + 1, title: l.title, quantity: l.quantity, quantityMax: l.quantityMax ?? null, estimate: !!l.estimate, unitCode: l.unitCode, unitPrice: l.unitPrice, taxRate: l.taxRate, taxCategory: "S", lineNet: calc.lines[i].net, section: l.section })),
      },
    },
  });
  await db.document.update({ where: { id: q.id }, data: { number: `CQ-A-${RUN}`, finalizedAt: new Date() } });
  [quoteId, customerId, projectId] = [q.id, c.id, p.id];
});

afterAll(async () => {
  await db.timeEntry.deleteMany({ where: { customerId } });
  await db.document.deleteMany({ where: { id: { in: drafts }, finalizedAt: null } });
});

async function convert(sections: string[] | undefined, opts: Parameters<typeof convertQuoteToInvoice>[2] = {}) {
  const res = await convertQuoteToInvoice(quoteId, sections, opts);
  if (!res.ok || !res.data) throw new Error(res.message);
  drafts.push(res.data.id);
  return db.document.findUniqueOrThrow({ where: { id: res.data.id }, include: { items: { orderBy: { position: "asc" } } } });
}

describe("Mehrteiliges Angebot umwandeln", () => {
  it("Summe ohne Richtwert, Option und laufende Kosten; Budget des Projekts in Stunden", async () => {
    const q = await db.document.findUniqueOrThrow({ where: { id: quoteId } });
    // 60 h + 16 h (Pauschale) zu 100 € und 4 Tage zu 1.000 €
    expect(q.netTotal.toNumber()).toBe(11600);
    const row = (await listProjects(customerId)).find((p) => p.id === projectId)!;
    // A1 16 h + A2 44 h + B3 Richtwert bis 12 h; die Tage aus B1 haben ihr eigenes Kontingent, die Pauschale B2 zählt nicht in Stunden
    expect(row).toMatchObject({ budgetType: "HOURS", budget: 72, budgetFrom: [`CQ-A-${RUN}`] });
  });

  it("Abschnitte aus zwei Teilen: Stunden einzeln, Pauschale als eine Position, Projekt übernommen", async () => {
    const inv = await convert(["A1", "B2"]);
    expect(inv.projectId).toBe(projectId);
    expect(inv.items.map((it) => [it.section, it.title, it.quantity.toNumber(), it.unitCode])).toEqual([
      ["A1", "Anforderungsworkshops mit dem Fachamt", 12, "HUR"],
      ["A1", "Auswertung und Protokolle", 4, "HUR"],
      ["B2", "B2 Barrierefreiheitsgutachten – Pauschale", 1, "LS"],
    ]);
    expect(inv.netTotal.toNumber()).toBe(3200);
  });

  it("Option nur auf Wunsch, laufende Kosten nie als einmalige Rechnung", async () => {
    const option = await convert(["C1"]);
    expect(option.items.map((it) => [it.section, it.unitPrice.toNumber()])).toEqual([["C1", 900]]);
    const recurring = await convertQuoteToInvoice(quoteId, ["C2"]);
    expect(recurring.ok).toBe(false);
    // Ohne Auswahl: alles Einmalige außer der Option
    const all = await convert(undefined);
    expect([...new Set(all.items.map((it) => it.section))]).toEqual(["A1", "A2", "B1", "B2", "B3"]);
  });

  it("Zeiten im Tagessatz-Abschnitt werden in Tage umgerechnet, Satz aus dem Angebot", async () => {
    const mk = (minutes: number) => db.timeEntry.create({ data: { customerId, projectId, description: "Prototyp", date: new Date(), durationMinutes: minutes, hourlyRate: 80 } });
    const [a, b] = [await mk(480), await mk(240)];
    const inv = await convert([], { time: [{ section: "B1", entryIds: [a.id, b.id] }] });
    expect(inv.items.map((it) => [it.section, it.quantity.toNumber(), it.unitCode, it.unitPrice.toNumber()])).toEqual([["B1", 1.5, "DAY", 1000]]);
    expect((await db.timeEntry.findMany({ where: { id: { in: [a.id, b.id] } } })).every((e) => e.invoiced && e.invoiceId === inv.id)).toBe(true);
  });
});
