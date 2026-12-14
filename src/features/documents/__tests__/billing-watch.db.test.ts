import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { QUOTE_YAML_EXAMPLE_V2 } from "@/lib/quote-yaml-spec";
import { convertQuoteToInvoice } from "../actions";
import { watchTone } from "../billing-progress";
import { getBillingWatch } from "../billing-watch";
import { importYamlQuote } from "../yaml-import";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Abrechnungs-Wächter gegen die Testdatenbank. */
assertTestDatabase(process.env.DATABASE_URL!);
const RUN = Date.now();
const created: string[] = [];
const entries: string[] = [];
afterAll(async () => {
  await db.timeEntry.updateMany({ where: { id: { in: entries } }, data: { invoiced: false, invoiceId: null } });
  await db.document.deleteMany({ where: { id: { in: created }, finalizedAt: null } });
  await db.timeEntry.deleteMany({ where: { id: { in: entries } } });
});

describe("Ampel", () => {
  it("bis 80 % ruhig, ab 80 % Achtung, über 100 % überschritten", () => {
    expect([watchTone(0, 40), watchTone(31.9, 40), watchTone(32, 40), watchTone(40, 40), watchTone(40.5, 40), watchTone(3, 0)]).toEqual(["ok", "ok", "near", "near", "over", "ok"]);
  });
});

describe("Abrechnungs-Wächter", () => {
  it("angenommenes Angebot mit Kontingent: Stand je Abschnitt, offene Zeiten, Überschreitung vorn", async () => {
    const res = await importYamlQuote(QUOTE_YAML_EXAMPLE_V2.replace("kuerzel: VMU", `kuerzel: W${String(RUN).slice(-3)}`).replace("name: Verein Muster e. V.", `name: Wächter ${RUN}`));
    if (!res.ok || !res.data) throw new Error(res.message);
    const quoteId = res.data.id;
    created.push(quoteId);
    // Entwurf zählt nicht
    expect((await getBillingWatch(50)).some((p) => p.quoteId === quoteId)).toBe(false);

    await db.document.update({ where: { id: quoteId }, data: { status: "ACCEPTED", number: `T-W-${RUN}` } });
    const quote = await db.document.findUniqueOrThrow({ where: { id: quoteId } });
    // A1 hat 13 h; 14 h Zeiten abrechnen → überschritten
    const e1 = await db.timeEntry.create({ data: { customerId: quote.customerId!, description: "Viel Arbeit", date: new Date(2026, 9, 6, 12), durationMinutes: 14 * 60, hourlyRate: 80 } });
    const e2 = await db.timeEntry.create({ data: { customerId: quote.customerId!, description: "Noch offen", date: new Date(2026, 9, 7, 12), durationMinutes: 90, hourlyRate: 80 } });
    entries.push(e1.id, e2.id);
    const inv = await convertQuoteToInvoice(quoteId, [], { time: [{ section: "A1", entryIds: [e1.id] }] });
    expect(inv.ok, inv.message).toBe(true);
    created.push(inv.ok ? inv.data!.id : "");

    const watch = (await getBillingWatch(50)).find((p) => p.quoteId === quoteId)!;
    expect(watch).toBeDefined();
    expect(watch.tone).toBe("over");
    expect(watch.openMinutes).toBe(90);
    expect(watch.sections.find((s) => s.key === "A1")).toMatchObject({ unit: "HUR", planned: 13, billed: 14, tone: "over" });
    expect(watch.sections.find((s) => s.key === "A2")).toMatchObject({ unit: "DAY", planned: 2.5, billed: 0, tone: "ok" });
    // Pauschalen haben kein Kontingent und stehen nicht im Wächter
    expect(watch.sections.map((s) => s.key)).not.toContain("B1");
  });

  it("Optionen zählen nicht, solange sie nicht beauftragt sind (wie auf der Projektseite)", async () => {
    const structure = JSON.stringify({
      salutation: "", costNotes: [], conditions: [], notIncluded: [], notIncludedIntro: "",
      parts: [{ key: "A", title: "", summary: "", period: "", description: "", sections: [{ key: "A1", title: "Konzept" }, { key: "A2", title: "Zusatzworkshop", option: true }] }],
    });
    const quote = await db.document.create({
      data: {
        type: "QUOTE", status: "ACCEPTED", number: `T-O-${RUN}`, buyerName: "Option", netTotal: 1000, taxTotal: 0, grossTotal: 1000, structure,
        items: { create: [
          { position: 1, title: "Konzept", quantity: 10, unitCode: "HUR", unitPrice: 100, taxRate: 0, taxCategory: "S", lineNet: 1000, section: "A1" },
          { position: 2, title: "Zusatzworkshop", quantity: 6, unitCode: "HUR", unitPrice: 100, taxRate: 0, taxCategory: "S", lineNet: 600, section: "A2" },
        ] },
      },
    });
    created.push(quote.id);
    const watch = (await getBillingWatch(50)).find((p) => p.quoteId === quote.id)!;
    expect(watch.sections.map((s) => s.key)).toEqual(["A1"]);
  });
});
