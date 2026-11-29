import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { QUOTE_YAML_EXAMPLE_V2 } from "@/lib/quote-yaml-spec";
import { convertQuoteToInvoice } from "../actions";
import { openTimeForQuote } from "../billing-actions";
import { sectionProgress } from "../billing-progress";
import { rowToDraft, type DocumentRow } from "../mappers";
import { importYamlQuote } from "../yaml-import";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Teil- und Monatsabrechnung gegen die Testdatenbank: anteilige Pauschale, Zeiten je Abschnitt, Abrechnungsstand. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
const created: string[] = [];
const entries: string[] = [];
afterAll(async () => {
  await db.timeEntry.updateMany({ where: { id: { in: entries } }, data: { invoiced: false, invoiceId: null } });
  await db.document.deleteMany({ where: { id: { in: created }, finalizedAt: null } });
  await db.timeEntry.deleteMany({ where: { id: { in: entries } } });
});

async function setup() {
  const res = await importYamlQuote(QUOTE_YAML_EXAMPLE_V2.replace("kuerzel: VMU", `kuerzel: B${String(RUN).slice(-3)}`).replace("name: Verein Muster e. V.", `name: Abrechnung ${RUN}`));
  if (!res.ok || !res.data) throw new Error(res.message);
  created.push(res.data.id);
  const quote = await db.document.findUniqueOrThrow({ where: { id: res.data.id }, include: { items: { orderBy: { position: "asc" } } } });
  return quote;
}

describe("Monats- und Teilabrechnung", () => {
  it("Pauschale anteilig: Betrag × Anteil, Anteil in Titel und Beschreibung, Stand 50 %", async () => {
    const quote = await setup();
    const res = await convertQuoteToInvoice(quote.id, ["B1"], { shares: { B1: 50 } });
    expect(res.ok, res.message).toBe(true);
    created.push(res.ok ? res.data!.id : "");
    const inv = await db.document.findUniqueOrThrow({ where: { id: res.ok ? res.data!.id : "" }, include: { items: true } });
    expect(inv.items.map((it) => [it.section, it.unitPrice.toNumber()])).toEqual([["B1", 450]]);
    expect(inv.items[0].title).toMatch(/Anteil 50 %/);
    expect(inv.items[0].description).toMatch(/^Anteil 50 % von 900,00/);

    const p = sectionProgress(rowToDraft(quote as unknown as DocumentRow).structure!, rowToDraft(quote as unknown as DocumentRow).items, [
      { lines: inv.items.map((it) => ({ section: it.section ?? "", quantity: it.quantity.toNumber(), unitCode: it.unitCode, net: it.lineNet.toNumber() })) },
    ]);
    expect(p.get("B1")).toMatchObject({ flat: true, flatNet: 900, flatBilled: 450, share: 50 });
    expect(p.get("A1")).toMatchObject({ unit: "HUR", planned: 13, billed: 0 });
  });

  it("Monat: Zeiten des Monats je Abschnitt, Satz aus dem Angebot, Einträge verknüpft, Leistungszeitraum", async () => {
    const quote = await setup();
    const mk = (day: number, minutes: number, description: string) =>
      db.timeEntry.create({ data: { customerId: quote.customerId!, description, date: new Date(2026, 9, day, 12), durationMinutes: minutes, hourlyRate: 95 } });
    const a = await mk(6, 90, "Registrierungsformular");
    const b = await mk(20, 240, "Datenimport");
    const other = await mk(3, 60, "Andere Zeit"); // gleicher Monat, aber nicht zugeordnet: bleibt offen
    entries.push(a.id, b.id, other.id);

    const open = await openTimeForQuote(quote.id, "2026-10");
    expect(open.ok && open.data!.entries.map((e) => e.description)).toEqual(["Andere Zeit", "Registrierungsformular", "Datenimport"]);
    expect(open.ok && open.data!.period).toEqual({ start: "2026-10-01", end: "2026-10-31" });

    const res = await convertQuoteToInvoice(quote.id, [], { time: [{ section: "A1", entryIds: [a.id, b.id] }], period: { start: "2026-10-01", end: "2026-10-31" } });
    expect(res.ok, res.message).toBe(true);
    const id = res.ok ? res.data!.id : "";
    created.push(id);
    const inv = await db.document.findUniqueOrThrow({ where: { id }, include: { items: true } });
    expect(inv.items.map((it) => [it.section, it.quantity.toNumber(), it.unitCode, it.unitPrice.toNumber()])).toEqual([["A1", 5.5, "HUR", 80]]);
    expect(inv.items[0].description).toBe("• 06.10.2026 Registrierungsformular (1,5 h)\n• 20.10.2026 Datenimport (4 h)");
    expect(inv.subject).toMatch(/Abrechnung Oktober 2026$/);
    expect(inv.serviceDateStart?.getDate()).toBe(1);
    expect(inv.serviceDateEnd?.getDate()).toBe(31);
    const linked = await db.timeEntry.findMany({ where: { id: { in: [a.id, b.id, other.id] } }, orderBy: { date: "asc" } });
    expect(linked.map((e) => [e.description, e.invoiced, e.invoiceId === id])).toEqual([
      ["Andere Zeit", false, false],
      ["Registrierungsformular", true, true],
      ["Datenimport", true, true],
    ]);
    // Schon abgerechnete Zeiten tauchen im Monat nicht mehr auf
    const again = await openTimeForQuote(quote.id, "2026-10");
    expect(again.ok && again.data!.entries.map((e) => e.description)).toEqual(["Andere Zeit"]);
  });

  it("ohne offene Zeiten und ohne Abschnitte: klare Meldung", async () => {
    const quote = await setup();
    const res = await convertQuoteToInvoice(quote.id, [], { time: [{ section: "A1", entryIds: [] }] });
    expect(res.ok).toBe(false);
  });
});
