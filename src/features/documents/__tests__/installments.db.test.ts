import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { calculate } from "@/lib/calc";
import { assertTestDatabase } from "@/test/test-db";
import { convertQuoteToInvoice, createCorrectedInvoice } from "../actions";
import { getDocument } from "../queries";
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

  /** Festgeschriebenes Angebot ohne Zahlungsplan */
  async function plainQuote(tag: string, items: { title: string; quantity: number; unitPrice: number; taxRate: number; estimate?: boolean; section?: string; unitCode?: string }[], structure: string | null = null) {
    const calc = calculate(items);
    const q = await db.document.create({
      data: {
        type: "QUOTE", status: "OPEN", customerId, buyerName: `Frei ${RUN}`, structure, netTotal: calc.net, taxTotal: calc.tax, grossTotal: calc.gross,
        items: { create: items.map((l, i) => ({ position: i + 1, unitCode: "LS", taxCategory: "S", lineNet: calc.lines[i].net, ...l })) },
      },
    });
    await db.document.update({ where: { id: q.id }, data: { number: `AB-${tag}-${RUN}`, finalizedAt: new Date() } });
    return q.id;
  }

  it("ohne Zahlungsplan: freie Abschläge zählen durch, die Schlussrechnung zieht sie ab", async () => {
    const q = await plainQuote("F", [{ title: "Website", quantity: 1, unitPrice: 5000, taxRate: 19 }]);
    const first = await load(idOf(await createDownPaymentInvoice(q, null, { label: "bei Auftrag", kind: "percent", value: 20 })));
    expect(first).toMatchObject({ installmentKind: "DOWN", installmentNo: 1 });
    expect(first.items[0]).toMatchObject({ title: "1. Abschlag bei Auftrag" });
    expect(first.items[0].description).toMatch(/^Abschlag zum Angebot/);
    expect(first.netTotal.toNumber()).toBe(1000);
    await finalize(first.id);
    const second = await load(idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 750 })));
    expect([second.installmentNo, second.netTotal.toNumber()]).toEqual([2, 750]);
    await finalize(second.id);
    // Eine gewöhnliche Rechnung über alles würde die Abschläge doppelt berechnen
    expect(await convertQuoteToInvoice(q)).toMatchObject({ ok: false, message: expect.stringContaining("Schlussrechnung") });
    expect((await load(idOf(await convertQuoteToInvoice(q, undefined, { final: true })))).netTotal.toNumber()).toBe(3250);
    expect(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 10 })).toMatchObject({ ok: false });
  });

  it("aus dem Plan mit anderer Höhe: gleiche Nummer, ohne Berufung auf den Plan; weitere zählen hinter dem Plan", async () => {
    const structure = serializeStructure({ ...EMPTY_STRUCTURE, paymentPlan: { rates: [{ label: "bei Auftrag", kind: "percent", value: 30, due: "" }, { label: "Mitte", kind: "percent", value: 30, due: "" }], finalLabel: "" } });
    const q = await plainQuote("P", [{ title: "Website", quantity: 1, unitPrice: 1000, taxRate: 19 }], structure);
    const changed = await load(idOf(await createDownPaymentInvoice(q, 0, { label: "bei Auftrag", kind: "percent", value: 40 })));
    expect([changed.installmentNo, changed.netTotal.toNumber()]).toEqual([1, 400]);
    expect(changed.items[0].description).not.toMatch(/Zahlungsplan/);
    expect((await load(idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 50 })))).installmentNo).toBe(3);
  });

  it("weist unsinnige Höhen und schon abgerechnete Angebote ab", async () => {
    const q = await plainQuote("U", [{ title: "Website", quantity: 1, unitPrice: 1000, taxRate: 19 }]);
    for (const custom of [{ label: "", kind: "percent" as const, value: 101 }, { label: "", kind: "amount" as const, value: 0 }, { label: "", kind: "amount" as const, value: -5 }])
      expect(await createDownPaymentInvoice(q, null, custom)).toMatchObject({ ok: false });
    expect(await createDownPaymentInvoice(q, null)).toMatchObject({ ok: false });
    expect(await convertQuoteToInvoice(q)).toMatchObject({ ok: true });
    expect(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 100 })).toMatchObject({ ok: false, message: expect.stringContaining("schon ganz abgerechnet") });
  });

  it("Angebot nur mit Richtwerten: Betrag geht, Prozent nicht", async () => {
    const q = await plainQuote("R", [{ title: "Beratung", quantity: 10, unitPrice: 100, taxRate: 19, estimate: true }]);
    // Richtwerte zählen nicht zur Angebotssumme
    expect((await load(q)).netTotal.toNumber()).toBe(0);
    expect(await createDownPaymentInvoice(q, null, { label: "", kind: "percent", value: 30 })).toMatchObject({ ok: false, message: expect.stringContaining("als Betrag") });
    expect((await load(idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 300 })))).netTotal.toNumber()).toBe(300);
  });

  it("Teilrechnung geht weiter, die letzte offene Leistung nur mit der Schlussrechnung", async () => {
    const section = (key: string) => ({ key, title: key });
    const structure = JSON.stringify({ ...EMPTY_STRUCTURE, parts: [{ key: "A", title: "Teil", sections: [section("A1"), section("A2")] }] });
    const q = await plainQuote("T", [
      { title: "Konzept", quantity: 1, unitPrice: 1000, taxRate: 19, section: "A1" },
      { title: "Umsetzung", quantity: 1, unitPrice: 3000, taxRate: 19, section: "A2" },
    ], structure);
    await finalize(idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 500 })));
    await finalize(idOf(await convertQuoteToInvoice(q, ["A1"])));
    expect(await convertQuoteToInvoice(q, ["A2"])).toMatchObject({ ok: false });
    expect(await convertQuoteToInvoice(q, ["A2"], { shares: { A2: 50 } })).toMatchObject({ ok: true });
    expect((await load(idOf(await convertQuoteToInvoice(q, ["A2"], { final: true })))).netTotal.toNumber()).toBe(2500);
  });

  it("korrigierter Abschlag nach Storno gehört weiter zum Angebot und wird abgezogen", async () => {
    const q = await plainQuote("K", [{ title: "Website", quantity: 1, unitPrice: 2000, taxRate: 19 }]);
    const wrong = idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 600 }));
    await finalize(wrong);
    await db.document.update({ where: { id: wrong }, data: { status: "CANCELLED" } });
    const fixed = await load(idOf(await createCorrectedInvoice(wrong)));
    expect(fixed).toMatchObject({ sourceDocumentId: q, installmentKind: "DOWN", installmentNo: 1 });
    expect(idOf(await createCorrectedInvoice(wrong))).toBe(fixed.id);
    await finalize(fixed.id);
    expect(idOf(await createCorrectedInvoice(wrong))).toBe(fixed.id);
    expect((await getDocument(wrong))!.reissued?.id).toBe(fixed.id);
    const final = idOf(await convertQuoteToInvoice(q, undefined, { final: true }));
    expect((await load(final)).netTotal.toNumber()).toBe(1400);

    // Den abgezogenen Abschlag stornieren und korrigieren: Die Schlussrechnung passt weiter dazu, keine Warnung
    await db.document.update({ where: { id: fixed.id }, data: { status: "CANCELLED" } });
    const again = await createCorrectedInvoice(fixed.id);
    expect(again).toMatchObject({ ok: true, message: "Korrigierte Rechnung als Entwurf angelegt" });
    await finalize(idOf(again));

    // Schlussrechnung storniert, danach noch ein Abschlag: Die Korrektur zieht den Stand von heute ab
    await finalize(final);
    await db.document.update({ where: { id: final }, data: { status: "CANCELLED" } });
    await finalize(idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 400 })));
    const corrected = await load(idOf(await createCorrectedInvoice(final)));
    expect([corrected.installmentKind, corrected.netTotal.toNumber()]).toEqual(["FINAL", 1000]);
  });

  it("stornierter Abschlag wird nicht neu gestellt, wenn die Schlussrechnung ihn nicht abgezogen hat", async () => {
    const q = await plainQuote("S", [{ title: "Website", quantity: 1, unitPrice: 2000, taxRate: 19 }]);
    const down = idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 600 }));
    await finalize(down);
    await db.document.update({ where: { id: down }, data: { status: "CANCELLED" } });
    expect((await load(idOf(await convertQuoteToInvoice(q, undefined, { final: true })))).netTotal.toNumber()).toBe(2000);
    expect(await createCorrectedInvoice(down)).toMatchObject({ ok: false, message: expect.stringContaining("doppelt") });
  });

  it("Monatsabrechnung: geht mit Abschlag weiter, bis das Kontingent voll wäre; Spannen und abgerechnete Abschnitte", async () => {
    const structure = JSON.stringify({ ...EMPTY_STRUCTURE, parts: [{ key: "A", title: "Teil", sections: [{ key: "A1", title: "Entwicklung" }] }] });
    const q = await plainQuote("M", [{ title: "Entwicklung", quantity: 20, unitPrice: 100, taxRate: 19, section: "A1", unitCode: "HUR" }], structure);
    await finalize(idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 500 })));
    const time = async (hours: number) => (await db.timeEntry.create({ data: { customerId, date: new Date(), description: "Arbeit", durationMinutes: hours * 60, hourlyRate: 100 } })).id;
    const period = { start: "2026-12-01", end: "2026-12-31" };
    const month = async (hours: number) => convertQuoteToInvoice(q, [], { time: [{ section: "A1", entryIds: [await time(hours)] }], period });
    expect(await month(12)).toMatchObject({ ok: true });
    expect(await month(8)).toMatchObject({ ok: false, message: expect.stringContaining("Schlussrechnung") });
  });

  it("kein Abschlag mehr, wenn alle Abschnitte abgerechnet sind", async () => {
    const structure = JSON.stringify({ ...EMPTY_STRUCTURE, parts: [{ key: "A", title: "Teil", sections: [{ key: "A1", title: "Konzept" }, { key: "A2", title: "Umsetzung" }] }] });
    const q = await plainQuote("G", [
      { title: "Konzept", quantity: 1, unitPrice: 1000, taxRate: 19, section: "A1" },
      { title: "Umsetzung", quantity: 1, unitPrice: 3000, taxRate: 19, section: "A2" },
    ], structure);
    expect(await convertQuoteToInvoice(q, ["A1"])).toMatchObject({ ok: true });
    expect(await convertQuoteToInvoice(q, ["A2"])).toMatchObject({ ok: true });
    expect(await createDownPaymentInvoice(q, null, { label: "", kind: "amount", value: 100 })).toMatchObject({ ok: false, message: expect.stringContaining("schon ganz abgerechnet") });
  });

  it("Angebot nennt je Abschlag, was bezahlt ist", async () => {
    const q = await plainQuote("Z", [{ title: "Website", quantity: 1, unitPrice: 1000, taxRate: 19 }]);
    const id = idOf(await createDownPaymentInvoice(q, null, { label: "", kind: "percent", value: 50 }));
    await finalize(id);
    await db.payment.create({ data: { documentId: id, amount: 200, paymentDate: new Date(), method: "BANK_TRANSFER" } });
    const down = (await getDocument(q))!.derived.find((x) => x.id === id)!;
    expect(down).toMatchObject({ net: 500, gross: 595, paid: 200 });
  });

  it("Projektseite zeigt den Stand des Zahlungsplans", async () => {
    const p = await db.project.create({ data: { customerId, name: `Website ${RUN}` } });
    await db.document.update({ where: { id: quoteId }, data: { projectId: p.id } });
    const [q] = (await quotesByProject([p.id])).get(p.id)!;
    expect(q.plan).toEqual({ text: "2 von 2 Abschlägen gestellt", due: 0, done: false, planned: true });
  });
});
