import { describe, expect, it } from "vitest";
import { parseQuoteYaml, QuoteYamlError, type ParseOptions } from "../quote-yaml";

const OPTS: ParseOptions = { rates: { stundensatz: 95, stundensatz_event: 80, stundensatz_beratung: 100, tagessatz: 800 }, paymentTermDays: 14 };

describe("YAML Format 3", () => {
  it("einfaches Angebot ohne Teile: positionen mit Pauschale, Stunden und Spanne", () => {
    const q = parseQuoteYaml(
      `format: 3
art: angebot
kunde: { kuerzel: VMU }
datum: 2026-11-21
betreff: Relaunch Vereinswebsite
positionen:
  - { leistung: Konzept und Abstimmung, pauschale: 900 }
  - { leistung: Umsetzung, stunden: 24, satz: stundensatz }
  - { leistung: Schulung, stunden: 2-3, richtwert: true }
  - ["Tests", 3]
konditionen:
  bausteine: [zahlung]
`,
      OPTS,
    );
    expect(q.kind).toBe("QUOTE");
    expect(q.structure.parts).toEqual([]);
    expect(q.subject).toBe("Relaunch Vereinswebsite");
    expect(q.items.map((it) => [it.title, it.quantity, it.unitCode, it.unitPrice, it.estimate, it.quantityMax])).toEqual([
      ["Konzept und Abstimmung", "1", "LS", "900,00", false, ""],
      ["Umsetzung", "24", "HUR", "95,00", false, ""],
      ["Schulung", "2", "HUR", "95,00", true, "3"],
      ["Tests", "3", "HUR", "95,00", false, ""],
    ]);
    expect(q.structure.conditions[0]).toMatch(/^\*\*Zahlung:\*\*/);
  });

  it("Rechnung mit Bezug und Monat: Abschnitte ohne Preis löst der Import aus dem Angebot", () => {
    const q = parseQuoteYaml(
      `format: 3
art: rechnung
bezug: { angebot: MD-A-20261115-0001 }
leistungszeitraum: 2026-11
positionen:
  - { abschnitt: a1, leistung: Einrichtung der Veranstaltung, stunden: 6.5 }
  - { abschnitt: B1, leistung: Konzept, pauschale: 900 }
`,
      OPTS,
    );
    expect([q.kind, q.quoteRef]).toEqual(["INVOICE", "MD-A-20261115-0001"]);
    expect(q.servicePeriod).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(q.items.map((it) => [it.section, it.quantity, it.unitPrice])).toEqual([
      ["A1", "6,5", ""],
      ["B1", "1", "900,00"],
    ]);
  });

  it("frei stehende Rechnung, Zeitraum von bis, Zahlungsziel", () => {
    const q = parseQuoteYaml(
      `format: 3
art: rechnung
kunde: { name: Test GmbH, adresse: ["Weg 1", "10115 Berlin"] }
leistungszeitraum: { von: 03.11.2026, bis: 2026-11-07 }
zahlungsziel: 30
positionen:
  - { leistung: Workshop, tage: 1 }
`,
      OPTS,
    );
    expect(q.servicePeriod).toEqual({ start: "2026-11-03", end: "2026-11-07" });
    expect(q.dueDays).toBe(30);
    expect(q.items[0]).toMatchObject({ unitCode: "DAY", unitPrice: "800,00" });
  });

  it("Fehler: Spanne in Rechnung, abschnitt ohne Bezug, Teile in Rechnung, beides gemischt, unbekannte Art", () => {
    const base = "format: 3\nart: rechnung\nkunde: { kuerzel: X }\n";
    expect(() => parseQuoteYaml(base + "positionen:\n  - { leistung: A, stunden: 5-7 }\n", OPTS)).toThrow(/keine Spannen/);
    expect(() => parseQuoteYaml(base + "positionen:\n  - { abschnitt: A1, leistung: A, stunden: 5 }\n", OPTS)).toThrow(/bezug/);
    expect(() => parseQuoteYaml(base + "teile:\n  - { titel: A, abschnitte: [] }\n", OPTS)).toThrow(/nicht aus teile/);
    expect(() => parseQuoteYaml("kunde: { kuerzel: X }\npositionen: [A]\nabschnitte: []\n", OPTS)).toThrow(/nicht beides/);
    expect(() => parseQuoteYaml("art: lieferschein\nkunde: { kuerzel: X }\npositionen: [A]\n", OPTS)).toThrow(QuoteYamlError);
  });

  it("Format 2 läuft unverändert weiter (Kunde ist Pflicht ohne Bezug)", () => {
    expect(() => parseQuoteYaml("art: rechnung\npositionen: [A]\n", OPTS)).toThrow(/Kunde fehlt/);
  });
});

describe("Beispiele der Formatbeschreibung", () => {
  it("einfaches Angebot und Rechnung lesen sich ohne Hinweise", async () => {
    const { YAML_EXAMPLE_SIMPLE, YAML_EXAMPLE_INVOICE } = await import("../quote-yaml-spec");
    const simple = parseQuoteYaml(YAML_EXAMPLE_SIMPLE, OPTS);
    expect([simple.kind, simple.items.length, simple.warnings]).toEqual(["QUOTE", 3, []]);
    const invoice = parseQuoteYaml(YAML_EXAMPLE_INVOICE, OPTS);
    expect([invoice.kind, invoice.quoteRef, invoice.items.length, invoice.warnings]).toEqual(["INVOICE", "MD-A-20261115-0001", 2, []]);
  });
});
