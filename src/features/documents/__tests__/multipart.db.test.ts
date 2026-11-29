import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { QUOTE_YAML_EXAMPLE } from "@/lib/quote-yaml-example";
import { convertQuoteToInvoice, saveDocument } from "../actions";
import { importYamlQuote, previewYamlQuote } from "../yaml-import";
import { draftToXRechnungInput, rowToDraft, type DocumentRow } from "../mappers";
import { getCompanySettings } from "@/features/settings/queries";
import { generateXRechnung } from "@/lib/xrechnung";
import { validateXRechnungXml } from "@/lib/xrechnung-validator";

// Server-Actions laufen hier ohne Next-Request – Cache-Invalidierung ist ein No-op
vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/**
 * Mehrteilige Angebote gegen die Testdatenbank (storage/db/test.db): YAML-Import inkl. Kundenanlage,
 * Teilrechnung aus ausgewählten Abschnitten, Richtwerte nie auf Rechnungen, Gliederung nach dem Festschreiben gesperrt.
 */
assertTestDatabase(process.env.DATABASE_URL!);
const created: string[] = [];

afterAll(async () => {
  // Nur Entwürfe und nicht festgeschriebene Testdaten – festgeschriebene sind per Trigger gesperrt und bleiben in der Testdatenbank
  await db.document.deleteMany({ where: { id: { in: created }, finalizedAt: null } });
});

const load = async (id: string) => {
  const d = await db.document.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { position: "asc" } } } });
  return { row: d, draft: rowToDraft(d as unknown as DocumentRow) };
};

describe("Mehrteilige Angebote", () => {
  let quoteId = "";

  it("Vorschau: Kunde wird neu angelegt, Abschnitte und Summe stimmen", async () => {
    const res = await previewYamlQuote(QUOTE_YAML_EXAMPLE);
    expect(res.ok).toBe(true);
    if (!res.ok || !res.data) return;
    expect(res.data.customer.status).toBe("new");
    expect(res.data.parts.flatMap((p) => p.sections.map((s) => s.key))).toEqual(["A1", "A2", "B1", "B2", "C1"]);
    expect(res.data.net).toBe(3540); // Sätze aus dem YAML: 80 / 100 / 800
    expect(res.data.estimates).toBe(2);
  });

  it("Import legt Kunde und Angebotsentwurf mit Gliederung an; zweiter Import findet den Kunden", async () => {
    const res = await importYamlQuote(QUOTE_YAML_EXAMPLE);
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    expect(res.data.customerCreated).toBe(true);
    quoteId = res.data.id;
    created.push(quoteId);

    const { row, draft } = await load(quoteId);
    expect(row.type).toBe("QUOTE");
    expect(row.netTotal.toNumber()).toBe(3540); // Richtwerte (B2) zählen nicht
    expect(draft.structure?.parts.map((p) => p.key)).toEqual(["A", "B", "C"]);
    expect(draft.structure?.notIncluded).toContain("Leistungen und Kosten Dritter");
    expect(draft.structure?.conditions.map((c) => c.match(/^\*\*(.+?):/)?.[1])).toEqual(["Abrechnung", "Zahlung", "Umsatzsteuer", "Vertrag", "Datenschutz"]);
    expect(draft.items.filter((it) => it.estimate).map((it) => [it.section, it.quantity, it.quantityMax])).toEqual([
      ["B2", "5", "7"],
      ["B2", "2", "3"],
    ]);
    const customer = await db.customer.findFirstOrThrow({ where: { shortCode: "VMU" } });
    expect(customer.companyName).toBe("Verein Muster e. V.");
    expect(row.customerId).toBe(customer.id);

    const again = await importYamlQuote(QUOTE_YAML_EXAMPLE);
    expect(again.ok && again.data?.customerCreated).toBe(false);
    if (again.ok && again.data) created.push(again.data.id);
  });

  it("Teilrechnung: B1 und C1 als je eine Pauschal-Position, Gliederung ohne Angebotslisten", async () => {
    const res = await convertQuoteToInvoice(quoteId, ["B1", "C1"]);
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    created.push(res.data.id);
    const { row, draft } = await load(res.data.id);
    expect(row.type).toBe("INVOICE");
    expect(row.subject).toBe("Jahrestagung 2027, Online-Antrag und Systemauswahl – Teilrechnung B1, C1");
    expect(draft.items.map((it) => [it.section, it.title, it.quantity, it.unitCode, it.unitPrice])).toEqual([
      ["B1", "B1 Klärung und Konzept – Pauschale", "1", "LS", "500,00"],
      ["C1", "C1 Anforderungsprofil – Pauschale", "1", "LS", "800,00"],
    ]);
    expect(draft.items[0].description).toBe("• Feldkonzept: Pflichtangaben, Unterlagen, Bedingungen\n• Zwei Abstimmungsrunden mit der Geschäftsstelle");
    expect(row.netTotal.toNumber()).toBe(1300);
    expect(draft.structure?.parts.map((p) => [p.key, p.sections.map((s) => s.key)])).toEqual([
      ["B", ["B1"]],
      ["C", ["C1"]],
    ]);
    expect(draft.structure?.notIncluded).toEqual([]);
  });

  it("A1 nach Aufwand: Stunden einzeln, XRechnung ohne Fehler", async () => {
    const res = await convertQuoteToInvoice(quoteId, ["A1"]);
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    created.push(res.data.id);
    const { row, draft } = await load(res.data.id);
    expect(draft.items.map((it) => [it.quantity, it.unitCode, it.unitPrice])).toEqual([
      ["6", "HUR", "80,00"],
      ["4", "HUR", "80,00"],
      ["3", "HUR", "80,00"],
    ]);
    expect(row.netTotal.toNumber()).toBe(1040);
    // Vollständige Verkäuferdaten (die Testdatenbank hat keine Firmendaten); Käuferreferenz ist XRechnung-Pflicht
    const seller = {
      companyName: "Muster Beratung", ownerName: "Erika Muster", street: "Beispielweg 1", zip: "10115", city: "Berlin", countryCode: "DE",
      email: "rechnung@muster.example", phone: "+49 30 123456", vatId: null, taxNumber: "30/123/45678", isSmallBusiness: true,
      iban: "DE89370400440532013000", bic: "COBADEFFXXX", accountHolder: "Erika Muster", legalForm: null, registerCourt: null, registerNumber: null,
    } as unknown as NonNullable<Awaited<ReturnType<typeof getCompanySettings>>>;
    const xml = generateXRechnung(draftToXRechnungInput({ ...draft, buyerReference: "VMU-2026", buyer: { ...draft.buyer, email: "info@pro-region.example" } }, "TEST-R-20261113-0001", seller, undefined, { smallBusiness: true }));
    const report = validateXRechnungXml(xml, { smallBusiness: true });
    expect(report.issues.filter((i) => i.level === "error")).toEqual([]);
  });

  it("Richtwerte werden mit der unteren Menge zu normalen Positionen", async () => {
    const res = await convertQuoteToInvoice(quoteId, ["B2"]);
    expect(res.ok && res.message).toMatch(/Richtwert-Positionen mit der unteren Menge/);
    if (!res.ok || !res.data) return;
    created.push(res.data.id);
    const { draft } = await load(res.data.id);
    expect(draft.items.map((it) => [it.quantity, it.estimate, it.quantityMax])).toEqual([
      ["5", false, ""],
      ["2", false, ""],
    ]);
  });

  it("Rechnungen mit Richtwerten lehnt das Schema ab", async () => {
    const { draft } = await load(quoteId);
    const res = await saveDocument(null, { ...draft, type: "INVOICE", serviceDateStart: "2026-12-01", dueDate: "2026-12-31" });
    expect(res.ok).toBe(false);
    expect(!res.ok && res.fieldErrors?.items?.[0]).toMatch(/keine Richtwerte/);
  });

  it("Leere Auswahl ergibt keine Rechnung", async () => {
    const res = await convertQuoteToInvoice(quoteId, ["X9"]);
    expect(res.ok).toBe(false);
  });

  it("GoBD: Gliederung festgeschriebener Dokumente ist gesperrt", async () => {
    const doc = await db.document.create({ data: { type: "QUOTE", status: "OPEN", structure: JSON.stringify({ salutation: "Hallo", parts: [] }) } });
    await db.document.update({ where: { id: doc.id }, data: { finalizedAt: new Date(), number: `GOBD-TEST-${doc.id}` } });
    await expect(db.document.update({ where: { id: doc.id }, data: { structure: null } })).rejects.toThrow(/GoBD/);
  });
});
