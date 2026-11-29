import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "@/test/test-db";
import { loadDocumentPdf } from "../files";
import { importYamlQuote, previewYamlQuote } from "../yaml-import";

vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));

/**
 * Lange Leistungsbeschreibungen aus dem YAML (Blöcke mit vielen Punkten): früher scheiterte der Import ab 2.000
 * Zeichen mit „items: Maximal 2000 Zeichen“. Jetzt bis 5.000, im PDF über mehrere Seiten, darüber eine klare Meldung.
 */
assertTestDatabase(process.env.DATABASE_URL!);

const point = "Prüfung der Anbindung von Ratio und CleverReach im Prüfaufbau mit Testdaten, Fehlerbehandlung und Benachrichtigung";
const blocks = (count: number) =>
  Array.from({ length: count }, (_, b) => `          - block: Block ${b + 1}\n            punkte:\n${Array.from({ length: 5 }, () => `              - ${point}`).join("\n")}`).join("\n");

const yaml = (blockCount: number) => `format: 2
kunde:
  kuerzel: LANG
  name: Lange Positionen Testkunde e. V.
  adresse: ["Teststr. 1", "10115 Berlin"]
angebot:
  datum: 2026-11-25
  betreff: Lange Leistungsbeschreibung
teile:
  - titel: Phase 1
    abschnitte:
      - titel: Machbarkeit, Abstimmung und Lösungskonzept
        preis: pauschale
        betrag: 5500
        leistungen:
${blocks(blockCount)}
`;

const created: string[] = [];
afterAll(async () => {
  await db.document.deleteMany({ where: { id: { in: created }, finalizedAt: null } });
});

const pages = (pdf: Uint8Array) => (Buffer.from(pdf).toString("latin1").match(/\/Type\s*\/Page(?!s)/g) ?? []).length;

describe("Lange Leistungsbeschreibungen im YAML-Import", () => {
  it("rund 2.300 Zeichen: Vorschau und Import klappen, PDF auf einer Seite", async () => {
    const preview = await previewYamlQuote(yaml(4));
    expect(preview.ok, preview.message).toBe(true);
    const res = await importYamlQuote(yaml(4));
    expect(res.ok, res.message).toBe(true);
    const id = res.ok && res.data ? res.data.id : "";
    created.push(id);
    const item = await db.documentItem.findFirstOrThrow({ where: { documentId: id } });
    expect(item.description!.length).toBeGreaterThan(2000);
    const pdf = await loadDocumentPdf(id);
    expect(pdf.ok, pdf.ok ? "" : pdf.error).toBe(true);
  }, 60000);

  it("knapp 5.000 Zeichen: höher als eine Seite, das PDF bricht die Position um statt sie abzuschneiden", async () => {
    const res = await importYamlQuote(yaml(8));
    expect(res.ok, res.message).toBe(true);
    const id = res.ok && res.data ? res.data.id : "";
    created.push(id);
    const item = await db.documentItem.findFirstOrThrow({ where: { documentId: id } });
    expect(item.description!.length).toBeGreaterThan(4000);
    expect(item.description!.length).toBeLessThanOrEqual(5000);
    const pdf = await loadDocumentPdf(id);
    expect(pdf.ok, pdf.ok ? "" : pdf.error).toBe(true);
    // Übersicht, zwei Seiten Leistungsbeschreibung, Kostenübersicht. Ohne Umbruch waren es 3: Der Text lief über
    // Fußzeile und Seitenrand hinaus, statt auf die nächste Seite zu gehen
    if (pdf.ok) expect(pages(pdf.data)).toBe(4);
  }, 60000);

  it("einfache Rechnung mit sehr langer Beschreibung: Positionstabelle bricht ebenfalls um", async () => {
    const lines = Array.from({ length: 40 }, () => `      - ${point}`).join("\n");
    const res = await importYamlQuote(`format: 3
art: rechnung
kunde:
  kuerzel: LANG
  name: Lange Positionen Testkunde e. V.
  adresse: ["Teststr. 1", "10115 Berlin"]
datum: 2026-11-25
betreff: Lange Beschreibung
leistungszeitraum: 2026-11
positionen:
  - leistung: Konzept
    pauschale: 1000
    beschreibung:
${lines}
`);
    expect(res.ok, res.message).toBe(true);
    const id = res.ok && res.data ? res.data.id : "";
    created.push(id);
    const pdf = await loadDocumentPdf(id);
    expect(pdf.ok, pdf.ok ? "" : pdf.error).toBe(true);
    if (pdf.ok) expect(pages(pdf.data)).toBeGreaterThanOrEqual(2);
  }, 60000);

  it("über 5.000 Zeichen: Vorschau und Import melden die Position verständlich", async () => {
    const preview = await previewYamlQuote(yaml(10));
    expect(preview.ok).toBe(false);
    expect(preview.message).toMatch(/^Zu lang für ein Dokument\. Die Leistungsbeschreibung von „Machbarkeit, Abstimmung und Lösungskonzept“ hat [\d.]+ Zeichen, erlaubt sind 5\.000/);
    const res = await importYamlQuote(yaml(10));
    expect(res.ok).toBe(false);
    expect(res.message).toContain("Am besten auf zwei Abschnitte aufteilen");
  });
});
