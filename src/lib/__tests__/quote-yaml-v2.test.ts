// @vitest-environment node
import { describe, expect, it } from "vitest";
import { calculate } from "../calc";
import { parseQuoteYaml, QuoteYamlError, type ParseOptions } from "../quote-yaml";
import { draftItemsToCalc } from "@/features/documents/mappers";
import { EMPTY_BUYER, newItem } from "@/features/documents/types";
import { buildRenderModel } from "@/features/templates/render-model";
import { TEMPLATE_DEFAULTS } from "@/features/templates/types";

const OPTS: ParseOptions = {
  rates: { stundensatz: 100, stundensatz_event: 80, stundensatz_beratung: 100, tagessatz: 800 },
  paymentTermDays: 14,
  smallBusiness: true,
  firstPerson: true,
};

const proposal = (q: ReturnType<typeof parseQuoteYaml>) =>
  buildRenderModel(TEMPLATE_DEFAULTS, null, {
    kind: "QUOTE",
    smallBusiness: true,
    number: "EM-A-20261115-0001",
    isDraft: false,
    issueDate: "2026-11-15",
    serviceDateStart: "",
    serviceDateEnd: "",
    dueDate: "",
    validUntil: "2026-12-15",
    buyer: EMPTY_BUYER,
    items: draftItemsToCalc(q.items.map((it) => ({ ...newItem("0"), ...it }))),
    introText: q.introText,
    closingText: null,
    leitwegId: "",
    purchaseOrderReference: "",
    taxExemptionReason: "",
    structure: q.structure,
    subject: q.subject,
  }).proposal!;

const HEAD = `kunde:
  kuerzel: VMU
  name: Muster Verband e.V.
angebot:
  datum: 2026-11-15
  betreff: Test
`;

// ── Die drei Angebote vom 15.11.2026 im neuen Format ──
const VIP = `${HEAD}teile:
  - titel: VIP-Treff 2027
    abschnitte:
      - titel: Vorbereitung und Einsatz vor Ort
        preis: pauschale
        betrag: 2000
        meta: 27. bis 30.01.2027
        summe_label: Pauschale für Vorbereitung und Einsatz vor Ort
        kosten_titel: VIP-Treff 2027, Vorbereitung und Einsatz vor Ort (Pauschale)
        rechnung: nach der Veranstaltung
        leistungen:
          - block: Vorbereitung
            punkte:
              - Prüfung und Anpassung der Veranstaltung in Eventplattform
              - Unterstützung beim Datenimport
          - block: Einsatz vor Ort in Bad Neuenahr
            punkte:
              - Mi, 27.01.2027 Anreise und Vorbereitung vor Ort (halber Tag)
              - Do, 28.01. und Fr, 29.01.2027 volle Einsatztage
        hinweise:
          - "**Reisekosten:** Anreise, Unterkunft und Verpflegung trägt der Verband."
`;

const DIGI26 = `${HEAD}teile:
  - titel: Digitalisierung 2026
    abschnitte:
      - titel: Digitaler Mitgliedsantrag
        preis: pauschale
        betrag: 1150
        meta: ca. 11,5 h
        rechnung: 15.12.2026
        leistungen: [Feldkonzept, Klickbarer Entwurf]
      - titel: Abgleich Ratio und CleverReach
        preis: pauschale
        betrag: 1300
        rechnung: 15.12.2026
        leistungen: [Zieldefinition, Bestandsaufnahme]
      - titel: Ergebnisse
        preis: pauschale
        betrag: 400
        rechnung: 15.12.2026
        leistungen: [Zwischenstand, Ergebnisdokument]
kosten_hinweise:
  - Gesamtaufwand ca. 28,5 Stunden à 100 €.
`;

const DIGI27 = `${HEAD}teile:
  - titel: Digitalisierung 2027
    abschnitte:
      - titel: Umsetzung digitaler Mitgliedsantrag
        preis: pauschale
        verbindlichkeit: richtwert
        betrag: [1500, 2000]
        festlegung: Verbindlich nach Abschluss des Konzepts 2026
        leistungen: [Aufbau des Antrags]
      - titel: Automatischer Abgleich Ratio und CleverReach
        preis: pauschale
        verbindlichkeit: richtwert
        betrag: [1450, 1450]
        leistungen: [Neue Mitglieder werden automatisch angelegt]
      - titel: Bereinigung der Verteiler
        preis: pauschale
        verbindlichkeit: richtwert
        betrag: [800, 1200]
        leistungen: [Aufräumen der Kategorien]
      - titel: Betreuung und Wartung
        preis: pauschale
        verbindlichkeit: option
        takt: monatlich
        intervall: quartal
        im_voraus: true
        betrag: 200
        summe_label: Pauschale pro Monat
        rechnung: quartalsweise im Voraus
        leistungen: [Überwachung, Support per E-Mail]
kosten_hinweise:
  - Summe der Richtwerte ca. 3.750 € bis 4.650 €.
`;

describe("Format 2: drei Angebote", () => {
  it("VIP-Treff: ein Preis, zwei Leistungsblöcke", () => {
    const q = parseQuoteYaml(VIP, OPTS);
    expect(q.warnings).toEqual([]);
    expect(q.items).toHaveLength(1);
    expect(q.items[0]).toMatchObject({ unitCode: "LS", unitPrice: "2000,00", estimate: false });
    expect(q.items[0].description).toBe(
      "Vorbereitung:\n• Prüfung und Anpassung der Veranstaltung in Eventplattform\n• Unterstützung beim Datenimport\nEinsatz vor Ort in Bad Neuenahr:\n• Mi, 27.01.2027 Anreise und Vorbereitung vor Ort (halber Tag)\n• Do, 28.01. und Fr, 29.01.2027 volle Einsatztage",
    );
    const p = proposal(q);
    expect(p.totals.at(-1)?.value).toBe("EUR 2.000,00");
    const s = p.parts[0].sections[0];
    expect(s.footer).toEqual(["Pauschale für Vorbereitung und Einsatz vor Ort", "EUR 2.000,00"]);
    expect(p.costs.rows).toEqual([
      { label: "VIP-Treff 2027, Vorbereitung und Einsatz vor Ort (Pauschale)", billing: "nach der Veranstaltung", amount: "EUR 2.000,00" },
    ]);
  });

  it("Digitalisierung 2026: drei Pauschalen, Summe 2.850 €, kein Hinweis zur Stundenzahl", () => {
    const q = parseQuoteYaml(DIGI26, OPTS);
    expect(q.warnings).toEqual([]);
    expect(calculate(draftItemsToCalc(q.items.map((it) => ({ ...newItem("0"), ...it })))).net).toBe(2850);
    expect(q.summary).toMatchObject({ fixed: 2850, estMin: 0, estMax: 0 });
    const p = proposal(q);
    expect(p.costs.rows.map((r) => [r.billing, r.amount])).toEqual([
      ["15.12.2026", "EUR 1.150,00"],
      ["15.12.2026", "EUR 1.300,00"],
      ["15.12.2026", "EUR 400,00"],
    ]);
  });

  it("Digitalisierung 2027: Richtwerte mit Summe, Festlegung, Option, keine Gesamtsumme von 0 €", () => {
    const q = parseQuoteYaml(DIGI27, OPTS);
    expect(q.warnings).toEqual([]);
    expect(q.summary).toMatchObject({ fixed: 0, estMin: 3750, estMax: 4650 });
    expect(q.summary.options).toEqual([{ key: "A4", title: "Betreuung und Wartung", amount: 200, cycle: "MONTH" }]);
    // Angebotssumme der App: weder Richtwerte noch Option
    expect(calculate(draftItemsToCalc(q.items.map((it) => ({ ...newItem("0"), ...it })))).net).toBe(0);
    const p = proposal(q);
    expect(p.totals).toEqual([]);
    const secs = p.parts[0].sections;
    expect(secs.map((s) => [s.kind, s.footer])).toEqual([
      ["richtwert", ["Richtwert", "EUR 1.500,00 bis 2.000,00"]],
      ["richtwert", ["Richtwert", "EUR 1.450,00"]],
      ["richtwert", ["Richtwert", "EUR 800,00 bis 1.200,00"]],
      ["option", ["Pauschale pro Monat", "EUR 200,00"]],
    ]);
    expect(secs[0].condition).toBe("Verbindlich nach Abschluss des Konzepts 2026");
    expect(secs[0].lines[0].value).toBe("EUR 1.500,00 bis 2.000,00");
    expect(secs[3].lines[0].value).toBe("EUR 200,00 pro Monat");
    expect(secs[3].meta).toBe("Option · Pauschale · pro Monat");
    expect(p.costs.extra.map((r) => r.amount)).toEqual(["EUR 1.500,00 bis 2.000,00", "EUR 1.450,00", "EUR 800,00 bis 1.200,00"]);
    expect(p.costs.extraTotal).toEqual({ label: "Summe der Richtwerte", amount: "EUR 3.750,00 bis 4.650,00" });
    expect(p.costs.options).toEqual([
      { label: "A4  Betreuung und Wartung (Option)", billing: "quartalsweise im Voraus", amount: "EUR 200,00 pro Monat" },
    ]);
    expect(p.overview[0]).toMatchObject({
      amount: null,
      estimate: "zzgl. Richtwert EUR 3.750,00 bis 4.650,00",
      optional: "optional: EUR 200,00 pro Monat",
    });
  });

  it("Betreuung als verbindlicher, wiederkehrender Betrag steht unter Laufende Kosten, nicht in der Summe", () => {
    const q = parseQuoteYaml(
      `${HEAD}teile:
  - titel: Betrieb
    abschnitte:
      - titel: Einrichtung
        preis: pauschale
        betrag: 500
        leistungen: [Einrichtung]
      - titel: Hosting
        preis: pauschale
        takt: jaehrlich
        betrag: 120
        leistungen: [Hosting]
`,
      OPTS,
    );
    expect(q.warnings).toEqual([]);
    const p = proposal(q);
    expect(p.totals.at(-1)?.value).toBe("EUR 500,00");
    expect(p.costs.recurring).toEqual([{ label: "A2  Hosting", billing: "", amount: "EUR 120,00 pro Jahr" }]);
    expect(q.structure.parts[0].sections[1]).toMatchObject({ cycle: "YEAR", option: false, estimate: false });
    expect(q.items[1]).toMatchObject({ unitCode: "ANN", estimate: true });
  });
});

describe("Format 2: Prüfung", () => {
  const section = (body: string) => `${HEAD}teile:\n  - titel: T\n    abschnitte:\n      - titel: S\n        leistungen: [Eins]\n${body}`;
  const fails = (body: string) => {
    try {
      parseQuoteYaml(section(body), OPTS);
    } catch (e) {
      expect(e).toBeInstanceOf(QuoteYamlError);
      return (e as Error).message;
    }
    throw new Error("kein Fehler");
  };

  it("pauschale ohne Betrag, Spanne bei fest, festlegung ohne richtwert, takt ohne pauschale, unbekannte Werte", () => {
    expect(fails("        preis: pauschale\n")).toMatch(/pauschale ohne betrag/);
    expect(fails("        preis: pauschale\n        verbindlichkeit: fest\n        betrag: [1000, 2000]\n")).toMatch(
      /Betragsspanne ist nur bei verbindlichkeit richtwert/,
    );
    expect(fails("        preis: pauschale\n        betrag: 100\n        festlegung: später\n")).toMatch(/festlegung gibt es nur/);
    expect(fails("        preis: aufwand\n        takt: monatlich\n")).toMatch(/takt .* nur bei preis pauschale/);
    expect(fails("        preis: pauschal-ish\n")).toMatch(/preis „pauschal-ish“ ist unbekannt/);
    expect(fails("        preis: pauschale\n        betrag: 1\n        verbindlichkeit: vielleicht\n")).toMatch(
      /verbindlichkeit „vielleicht“/,
    );
    expect(fails("        preis: pauschale\n        betrag: 1\n        takt: wöchentlich\n")).toMatch(/takt „wöchentlich“/);
  });

  it("mehrere Fehler stehen zusammen in einer Meldung", () => {
    const msg = fails("        preis: pauschale\n        verbindlichkeit: vielleicht\n");
    expect(msg.split("\n").length).toBeGreaterThanOrEqual(2);
  });

  it("unbekannte Schlüssel erscheinen als Hinweis, Summe im Kostenhinweis, die nicht passt, ebenso", () => {
    const q = parseQuoteYaml(
      `${HEAD}teile:\n  - titel: T\n    abschnitte:\n      - titel: S\n        preis: pauschale\n        betrag: 1000\n        leistungen: [Eins]\n        farbe: rot\nkosten_hinweise:\n  - Gesamtsumme ca. 5.000 €.\n`,
      OPTS,
    );
    expect(q.warnings.join("\n")).toMatch(/Schlüssel „farbe“ ist unbekannt/);
    expect(q.warnings.join("\n")).toMatch(/Kostenhinweis nennt 5\.000 €/);
  });
});

describe("Altes Format bleibt lesbar, nur Leistungen ohne Preis nicht", () => {
  it("art: richtwert mit festem Betrag und option: true (Angebot 3 im alten Format)", () => {
    const q = parseQuoteYaml(
      `${HEAD}teile:\n  - titel: T\n    abschnitte:\n      - titel: Umsetzung\n        art: richtwert\n        betrag: [1500, 2000]\n        positionen: [Aufbau]\n      - titel: Betreuung\n        art: pauschale\n        option: true\n        betrag: 200\n        positionen: [Support]\n`,
      OPTS,
    );
    expect(q.summary).toMatchObject({ fixed: 0, estMin: 1500, estMax: 2000 });
    expect(q.summary.options).toHaveLength(1);
    expect(q.info.join(" ")).toMatch(/alte Format/);
  });

  it("nur_leistung (Leistungen ohne Preis) ist ein Fehler mit Lösungshinweis", () => {
    expect(() =>
      parseQuoteYaml(
        `${HEAD}teile:\n  - titel: T\n    abschnitte:\n      - titel: Vorbereitung\n        art: pauschale\n        nur_leistung: true\n        positionen: [Eins]\n`,
        OPTS,
      ),
    ).toThrow(/block, punkte/);
  });

  it("pauschale ohne Betrag, aber mit Stunden, rechnet wie früher (Stunden × Satz) mit Hinweis", () => {
    const q = parseQuoteYaml(
      `${HEAD}teile:\n  - titel: T\n    abschnitte:\n      - titel: Konzept\n        art: pauschale\n        satz: stundensatz_beratung\n        positionen:\n          - ["Feldkonzept", 3]\n`,
      OPTS,
    );
    expect(q.summary.fixed).toBe(300);
    expect(q.info.join(" ")).toMatch(/Betrag der Pauschale aus Stunden × Satz/);
  });
});
