import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { calculate } from "@/lib/calc";
import { assertTestDatabase } from "@/test/test-db";
import { convertQuoteToInvoice } from "../actions";
import { createDownPaymentInvoice } from "../installment-actions";
import { dueDownPayments } from "../installments";
import { quotesByProject } from "@/features/projects/project-quotes";
import { EMPTY_STRUCTURE, serializeStructure } from "../structure";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/**
 * Zahlungsplan: Abschlagsrechnungen anteilig je Steuersatz, Schlussrechnung mit allen Leistungen und Abzug der
 * festgeschriebenen Abschläge (§ 14 Abs. 5 UStG). Ihre Summen sind der Rest, nichts wird doppelt gezählt.
 */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
let quoteId = "";
let customerId = "";

const lines = [
  { title: "Umsetzung", quantity: 80, unitCode: "HUR", unitPrice: 100, taxRate: 19 },
  { title: "Fachbuch", quantity: 1, unitCode: "LS", unitPrice: 2000, taxRate: 7 },
];

beforeAll(async () => {
  const c = await db.customer.create({ data: { customerNumber: `AB-${RUN}`, companyName: `Abschlag ${RUN}` } });
  const calc = calculate(lines);
  const structure = {
    ...EMPTY_STRUCTURE,
    paymentPlan: {
      rates: [
        { label: "bei Auftrag", kind: "percent" as const, value: 30, due: "" },
        { label: "nach dem Konzept", kind: "amount" as const, value: 2000, due: "" },
      ],
      finalLabel: "nach Abnahme",
    },
  };
  const q = await db.document.create({
    data: {
      type: "QUOTE",
      status: "OPEN",
      customerId: c.id,
      buyerName: c.companyName,
      structure: serializeStructure(structure),
      netTotal: calc.net,
      taxTotal: calc.tax,
      grossTotal: calc.gross,
      items: { create: lines.map((l, i) => ({ position: i + 1, title: l.title, quantity: l.quantity, unitCode: l.unitCode, unitPrice: l.unitPrice, taxRate: l.taxRate, taxCategory: "S", lineNet: calc.lines[i].net })) },
    },
  });
  await db.document.update({ where: { id: q.id }, data: { number: `AB-A-${RUN}`, finalizedAt: new Date() } });
  [quoteId, customerId] = [q.id, c.id];
});

afterAll(async () => {
  await db.document.deleteMany({ where: { customerId, finalizedAt: null } });
});

const idOf = (res: Awaited<ReturnType<typeof createDownPaymentInvoice>>) => {
  if (!res.ok || !res.data) throw new Error(res.message);
  return res.data.id;
};
const load = (id: string) => db.document.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { position: "asc" } } } });
let n = 0;
async function finalize(id: string) {
  await db.document.update({ where: { id }, data: { number: `AB-R-${RUN}-${++n}`, finalizedAt: new Date(), status: "OPEN" } });
}

describe("Abschlags- und Schlussrechnungen", () => {
  it("1. Abschlag: 30 % vom Angebot, anteilig je Steuersatz; das Angebot gilt als angenommen", async () => {
    const inv = await load(idOf(await createDownPaymentInvoice(quoteId, 0)));
    expect(inv).toMatchObject({ installmentKind: "DOWN", installmentNo: 1, sourceDocumentId: quoteId, salesOrderReference: `AB-A-${RUN}` });
    expect(inv.items.map((it) => [it.title, it.taxRate.toNumber(), it.lineNet.toNumber()])).toEqual([
      ["1. Abschlag bei Auftrag (19 %)", 19, 2400],
      ["1. Abschlag bei Auftrag (7 %)", 7, 600],
    ]);
    expect(inv.netTotal.toNumber()).toBe(3000);
    expect((await db.document.findUniqueOrThrow({ where: { id: quoteId } })).status).toBe("ACCEPTED");
    // Ein zweiter Klick legt keine zweite Rechnung an
    expect(idOf(await createDownPaymentInvoice(quoteId, 0))).toBe(inv.id);
    await finalize(inv.id);
  });

  it("Schlussrechnung wartet, solange ein Abschlag noch Entwurf ist", async () => {
    const second = idOf(await createDownPaymentInvoice(quoteId, 1));
    expect((await load(second)).netTotal.toNumber()).toBe(2000);
    const blocked = await convertQuoteToInvoice(quoteId, undefined, { final: true });
    expect(blocked).toMatchObject({ ok: false });
    await finalize(second);
  });

  it("Schlussrechnung: alle Leistungen, Abschläge je Steuersatz abgezogen, Summen sind der Rest", async () => {
    const inv = await load(idOf(await convertQuoteToInvoice(quoteId, undefined, { final: true })));
    expect(inv.installmentKind).toBe("FINAL");
    expect(inv.items.map((it) => [it.quantity.toNumber(), it.taxRate.toNumber(), it.lineNet.toNumber()])).toEqual([
      [80, 19, 8000],
      [1, 7, 2000],
      [-1, 19, -2400],
      [-1, 7, -600],
      [-1, 19, -1600],
      [-1, 7, -400],
    ]);
    expect(inv.items[2].title).toMatch(new RegExp(`^Abzüglich 1\\. Abschlagsrechnung AB-R-${RUN}-1 vom`));
    // Rest 5.000 € netto: 4.000 € zu 19 % und 1.000 € zu 7 %
    expect([inv.netTotal.toNumber(), inv.taxTotal.toNumber(), inv.grossTotal.toNumber()]).toEqual([5000, 830, 5830]);
    expect(await convertQuoteToInvoice(quoteId, undefined, { final: true })).toMatchObject({ ok: false });
    expect(await createDownPaymentInvoice(quoteId, 0)).toMatchObject({ ok: true });
  });

  it("Dashboard erinnert an Abschläge, deren Datum erreicht ist", async () => {
    const structure = { ...EMPTY_STRUCTURE, paymentPlan: { rates: [{ label: "bei Auftrag", kind: "percent" as const, value: 50, due: "2000-01-01" }], finalLabel: "" } };
    const q = await db.document.create({
      data: { type: "QUOTE", status: "OPEN", customerId, buyerName: `Frühbucher ${RUN}`, structure: serializeStructure(structure), netTotal: 1000, taxTotal: 190, grossTotal: 1190,
        items: { create: [{ position: 1, title: "Beratung", quantity: 10, unitCode: "HUR", unitPrice: 100, taxRate: 19, taxCategory: "S", lineNet: 1000 }] },
      },
    });
    await db.document.update({ where: { id: q.id }, data: { number: `AB-A2-${RUN}`, finalizedAt: new Date() } });
    const due = await dueDownPayments(new Date());
    expect(due.first).toEqual({ id: q.id, label: `AB-A2-${RUN} · Frühbucher ${RUN}`, text: "1. Abschlag bei Auftrag seit 01.01.2000" });
    idOf(await createDownPaymentInvoice(q.id, 0));
    expect((await dueDownPayments(new Date())).first?.id).not.toBe(q.id);
  });

  it("Projektseite zeigt den Stand des Zahlungsplans", async () => {
    const p = await db.project.create({ data: { customerId, name: `Website ${RUN}` } });
    await db.document.update({ where: { id: quoteId }, data: { projectId: p.id } });
    const [q] = (await quotesByProject([p.id])).get(p.id)!;
    expect(q.plan).toEqual({ text: "2 von 2 Abschlägen gestellt", due: 0, done: false });
  });
});
