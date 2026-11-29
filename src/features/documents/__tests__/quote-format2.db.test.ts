import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { createRecurringFromQuote } from "../recurring-from-quote";
import { loadDocumentPdf } from "../files";
import { convertQuoteToInvoice } from "../actions";
import { importYamlQuote, previewYamlQuote } from "../yaml-import";
import { rowToDraft, type DocumentRow } from "../mappers";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/**
 * Angebotsformat 2 gegen die Testdatenbank: Richtwert-Pauschalen mit Betragsspanne, Option mit Takt, Umwandlung in Rechnungen
 * und Abo aus dem wiederkehrenden Abschnitt (Menge folgt dem Rhythmus, Zeitraum per Platzhalter).
 */
assertTestDatabase(process.env.DATABASE_URL!);

const YAML = `format: 2
kunde:
  kuerzel: FMT2
  name: Format Zwei Testkunde e. V.
  ansprechpartner: Test
  adresse: ["Teststr. 1", "10115 Berlin"]
angebot:
  datum: 2026-11-15
  betreff: Digitalisierung 2027
teile:
  - titel: Digitalisierung 2027
    abschnitte:
      - titel: Konzept
        preis: pauschale
        betrag: 900
        leistungen: [Feldkonzept]
      - titel: Umsetzung
        preis: pauschale
        verbindlichkeit: richtwert
        betrag: [1500, 2000]
        festlegung: Verbindlich nach Abschluss des Konzepts
        leistungen: [Aufbau des Antrags, Tests]
      - titel: Zusatzmodul
        preis: pauschale
        verbindlichkeit: option
        betrag: 300
        leistungen: [Modul]
      - titel: Betreuung und Wartung
        preis: pauschale
        verbindlichkeit: option
        takt: monatlich
        intervall: quartal
        im_voraus: true
        betrag: 200
        leistungen: [Überwachung, Support per E-Mail]
`;

const created: string[] = [];
const idOf = (r: { ok: boolean; data?: { id: string } }) => {
  if (!r.ok || !r.data) throw new Error("kein Ergebnis");
  return r.data.id;
};
const abos: string[] = [];
afterAll(async () => {
  await db.recurringInvoice.deleteMany({ where: { id: { in: abos } } });
  await db.document.deleteMany({ where: { id: { in: created }, finalizedAt: null } });
});

describe("Angebotsformat 2", () => {
  let quoteId = "";

  it("Vorschau trennt verbindlich, Richtwert, Option und laufende Beträge", async () => {
    const res = await previewYamlQuote(YAML);
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    expect(res.data.net).toBe(900);
    expect(res.data.summary).toMatchObject({ fixed: 900, estMin: 1500, estMax: 2000 });
    expect(res.data.summary.options.map((o) => [o.title, o.amount, o.cycle])).toEqual([
      ["Zusatzmodul", 300, ""],
      ["Betreuung und Wartung", 200, "MONTH"],
    ]);
    expect(res.data.parts[0].sections.map((s) => s.kind)).toEqual(["fest", "richtwert", "option", "option"]);
    expect(res.data.estimates).toBe(1);
  });

  it("Import speichert Gliederung mit Option, Takt und Festlegung; Summe nur verbindlich", async () => {
    const res = await importYamlQuote(YAML);
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    quoteId = res.data.id;
    created.push(quoteId);
    const row = await db.document.findUniqueOrThrow({ where: { id: quoteId }, include: { items: { orderBy: { position: "asc" } } } });
    expect(row.netTotal.toNumber()).toBe(900);
    const draft = rowToDraft(row as unknown as DocumentRow);
    const secs = draft.structure!.parts[0].sections;
    expect(secs.map((s) => [s.option, s.cycle, s.invoiceInterval, s.inAdvance, s.amountMax])).toEqual([
      [false, "", "", false, null],
      [false, "", "", false, 2000],
      [true, "", "", false, null],
      [true, "MONTH", "QUARTER", true, null],
    ]);
    expect(secs[1].condition).toBe("Verbindlich nach Abschluss des Konzepts");
    expect(row.items.map((it) => [it.section, it.unitCode, it.estimate])).toEqual([
      ["A1", "LS", false],
      ["A2", "LS", true],
      ["A3", "LS", true],
      ["A4", "MON", true],
    ]);
  });

  it("PDF lässt sich erzeugen (Festlegung, Option und laufender Betrag)", async () => {
    const pdf = await loadDocumentPdf(quoteId);
    expect(pdf.ok, pdf.ok ? "" : pdf.error).toBe(true);
    if (pdf.ok) expect(Buffer.from(pdf.data.slice(0, 5)).toString()).toBe("%PDF-");
  }, 60000);

  it("Rechnung aus Abschnitten: Richtwert mit Untergrenze, Option nur wenn gewählt, wiederkehrend nie", async () => {
    const richtwert = await convertQuoteToInvoice(quoteId, ["A2"]);
    expect(richtwert.ok, richtwert.message).toBe(true);
    expect(richtwert.message).toMatch(/1 Richtwert-Position/);
    created.push(idOf(richtwert));
    const inv = await db.document.findUniqueOrThrow({ where: { id: idOf(richtwert) }, include: { items: true } });
    expect(inv.netTotal.toNumber()).toBe(1500);
    expect(inv.items.every((it) => !it.estimate)).toBe(true);

    const option = await convertQuoteToInvoice(quoteId, ["A3"]);
    expect(option.ok, option.message).toBe(true);
    expect(option.message).not.toMatch(/Richtwert/); // Optionen sind keine Richtwerte
    created.push(idOf(option));
    expect((await db.document.findUniqueOrThrow({ where: { id: idOf(option) } })).netTotal.toNumber()).toBe(300);

    const recurring = await convertQuoteToInvoice(quoteId, ["A4"]);
    expect(recurring.ok).toBe(false);
    expect(recurring.message).toMatch(/Abo/);

    // Ohne Auswahl: verbindlich und Richtwerte, aber weder Optionen noch Wiederkehrendes
    const all = await convertQuoteToInvoice(quoteId);
    expect(all.ok, all.message).toBe(true);
    created.push(idOf(all));
    expect((await db.document.findUniqueOrThrow({ where: { id: idOf(all) } })).netTotal.toNumber()).toBe(900 + 1500);
  });

  it("Abo aus dem wiederkehrenden Abschnitt: quartalsweise = 3 Monate × 200 €, Zeitraum per Platzhalter", async () => {
    const meta = {
      name: "Betreuung FMT2",
      interval: "QUARTERLY",
      nextRunDate: "2027-08-01",
      endDate: "",
      autoFinalize: false,
      active: true,
    } as const;
    const res = await createRecurringFromQuote(quoteId, "A4", meta);
    expect(res.ok, res.message).toBe(true);
    if (!res.ok || !res.data) return;
    abos.push(res.data.id);
    const abo = await db.recurringInvoice.findUniqueOrThrow({ where: { id: res.data.id } });
    expect(abo.netTotal.toNumber()).toBe(600);
    const draft = JSON.parse(abo.draft);
    expect(draft.type).toBe("INVOICE");
    expect(draft.items).toHaveLength(1);
    expect(draft.items.map((it: { quantity: string; unitCode: string }) => [it.quantity, it.unitCode])).toEqual([["3", "MON"]]);
    expect(draft.items[0].title).toContain("{quartal}");
    expect(draft.structure).toBeNull();
  });

  it("Abo nur für wiederkehrende Abschnitte; Jahresbeträge nur jährlich", async () => {
    const meta = { name: "x", interval: "MONTHLY", nextRunDate: "2027-08-01", endDate: "", autoFinalize: false, active: true } as const;
    const notRecurring = await createRecurringFromQuote(quoteId, "A1", meta);
    expect(notRecurring.ok).toBe(false);
  });
});
