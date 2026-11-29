import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { QUOTE_YAML_EXAMPLE_V2 } from "@/lib/quote-yaml-spec";
import { importYamlQuote, previewYamlQuote } from "../yaml-import";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/** Rechnungen per YAML (Format 3) gegen die Testdatenbank: mit Bezug auf ein Angebot und frei stehend. */
assertTestDatabase(process.env.DATABASE_URL!);
const created: string[] = [];
afterAll(async () => {
  await db.document.deleteMany({ where: { id: { in: created }, finalizedAt: null } });
});
const RUN = Date.now();

describe("Rechnung per YAML", () => {
  it("mit Bezug: Angebot per Nummer, Satz und Titel aus dem Abschnitt, Gliederung gekürzt, verknüpft", async () => {
    const quote = await importYamlQuote(QUOTE_YAML_EXAMPLE_V2.replace("kuerzel: VMU", `kuerzel: Y${String(RUN).slice(-3)}`).replace("name: Verein Muster e. V.", `name: YAML Rechnung ${RUN}`));
    expect(quote.ok, quote.message).toBe(true);
    const quoteId = quote.ok ? quote.data!.id : "";
    created.push(quoteId);
    const number = `T-A-${RUN}`;
    await db.document.update({ where: { id: quoteId }, data: { number } });

    const yaml = `format: 3
art: rechnung
bezug: { angebot: ${number} }
datum: 2026-11-30
leistungszeitraum: 2026-11
positionen:
  - { abschnitt: A1, stunden: 6.5 }
  - { abschnitt: B1, leistung: Konzept, pauschale: 900 }
`;
    const preview = await previewYamlQuote(yaml);
    expect(preview.ok, preview.message).toBe(true);
    expect(preview.ok && preview.data).toMatchObject({ kind: "INVOICE", reference: number, period: { start: "2026-11-01", end: "2026-11-30" }, net: 6.5 * 80 + 900 });

    const res = await importYamlQuote(yaml);
    expect(res.ok, res.message).toBe(true);
    const id = res.ok ? res.data!.id : "";
    created.push(id);
    expect(res.ok && res.data!.kind).toBe("INVOICE");
    const inv = await db.document.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { position: "asc" } } } });
    expect(inv).toMatchObject({ type: "INVOICE", status: "DRAFT", sourceDocumentId: quoteId, customerId: (await db.document.findUniqueOrThrow({ where: { id: quoteId } })).customerId });
    expect(inv.serviceDateStart?.toISOString().slice(0, 10)).toBe("2026-11-01");
    expect(inv.items.map((it) => [it.section, it.title, it.quantity.toNumber(), it.unitPrice.toNumber()])).toEqual([
      ["A1", "Vorbereitung", 6.5, 80],
      ["B1", "Konzept", 1, 900],
    ]);
    const structure = JSON.parse(inv.structure ?? "{}");
    expect(structure.parts.flatMap((p: { sections: { key: string }[] }) => p.sections.map((s) => s.key))).toEqual(["A1", "B1"]);
  });

  it("Fehler: unbekanntes Angebot und Abschnitt, den es im Angebot nicht gibt", async () => {
    const unknown = await previewYamlQuote(`format: 3\nart: rechnung\nbezug: { angebot: GIBTS-NICHT-${RUN} }\npositionen:\n  - { abschnitt: A1, stunden: 1 }\n`);
    expect(unknown.ok ? "" : unknown.message).toMatch(/nicht gefunden/);
  });

  it("frei stehend: neuer Kunde, Tagessatz aus den Einstellungen, Zahlungsziel", async () => {
    const res = await importYamlQuote(`format: 3
art: rechnung
kunde: { name: Freie Rechnung ${RUN}, adresse: ["Weg 1", "10115 Berlin"] }
datum: 2026-11-20
leistungszeitraum: { von: 2026-11-03, bis: 2026-11-04 }
zahlungsziel: 30
positionen:
  - { leistung: Workshop, tage: 2, preis: 700 }
`);
    expect(res.ok, res.message).toBe(true);
    const id = res.ok ? res.data!.id : "";
    created.push(id);
    const inv = await db.document.findUniqueOrThrow({ where: { id } });
    expect(inv.sourceDocumentId).toBeNull();
    expect([inv.serviceDateStart?.toISOString().slice(0, 10), inv.serviceDateEnd?.toISOString().slice(0, 10), inv.dueDate?.toISOString().slice(0, 10)]).toEqual(["2026-11-03", "2026-11-04", "2026-12-20"]);
    expect(inv.netTotal.toNumber()).toBe(1400);
  });
});
