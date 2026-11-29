import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { calculate } from "../calc";
import { parseQuantity, parseQuoteYaml, QuoteYamlError, type ParseOptions } from "../quote-yaml";
import { QUOTE_YAML_EXAMPLE } from "../quote-yaml-example";
import { draftItemsToCalc } from "@/features/documents/mappers";
import { EMPTY_BUYER, newItem } from "@/features/documents/types";
import { buildRenderModel } from "@/features/templates/render-model";
import { TEMPLATE_DEFAULTS } from "@/features/templates/types";

const RATES = { stundensatz: 90, stundensatz_event: 80, stundensatz_beratung: 100, tagessatz: 800 };
const OPTS: ParseOptions = { rates: RATES, paymentTermDays: 14, smallBusiness: true, firstPerson: true };

const model = (q: ReturnType<typeof parseQuoteYaml>, smallBusiness = true) =>
  buildRenderModel(TEMPLATE_DEFAULTS, null, {
    kind: "QUOTE",
    smallBusiness,
    number: "EM-A-20261020-0001",
    isDraft: false,
    issueDate: q.issueDate || "2026-11-13",
    serviceDateStart: "",
    serviceDateEnd: "",
    dueDate: "",
    validUntil: "2026-11-19",
    buyer: EMPTY_BUYER,
    items: draftItemsToCalc(q.items.map((it) => ({ ...newItem(smallBusiness ? "0" : "19"), ...it }))),
    introText: q.introText,
    closingText: null,
    leitwegId: "",
    purchaseOrderReference: "",
    taxExemptionReason: "",
    structure: q.structure,
    subject: q.subject,
  });

describe("parseQuantity", () => {
  it("liest Zahlen und Spannen", () => {
    expect(parseQuantity(6)).toEqual({ min: 6, max: null });
    expect(parseQuantity(0.5)).toEqual({ min: 0.5, max: null });
    expect(parseQuantity("6,5")).toEqual({ min: 6.5, max: null });
    expect(parseQuantity("5-7")).toEqual({ min: 5, max: 7 });
    expect(parseQuantity("10 – 14")).toEqual({ min: 10, max: 14 });
    expect(parseQuantity("3 bis 4")).toEqual({ min: 3, max: 4 });
    expect(parseQuantity("viel")).toBeNull();
  });
});

describe("YAML-Angebotsimport (Format aus dem Claude-Chat)", () => {
  const q = parseQuoteYaml(QUOTE_YAML_EXAMPLE, OPTS);
  const bySection = (key: string) => q.items.filter((it) => it.section === key);

  it("Kunde mit Anschrift als Liste, Absender nur zur Information", () => {
    expect(q.customer).toMatchObject({ shortCode: "VMU", name: "Verein Muster e. V.", contact: "Anna Berger", street: "Marktplatz 3", zip: "79098", city: "Freiburg" });
    expect(q.sender?.name).toBe("Erika Muster");
    expect(q.issueDate).toBe("2026-11-13");
    expect(q.subject).toBe("Jahrestagung 2027, Online-Antrag und Systemauswahl");
    expect(q.structure.salutation).toBe("Liebe Anna,");
    expect(q.introText).toMatch(/^vielen Dank/);
    expect(q.warnings).toEqual([]);
  });

  it("Teile mit Kurzbeschreibung und Zeitraum, Abschnitte mit Art", () => {
    expect(q.structure.parts.map((p) => [p.key, p.summary, p.period])).toEqual([
      ["A", "Technische Vorbereitung und Eventsupport vor Ort", "Nov. 2026 bis Jan. 2027"],
      ["B", "Antragsstrecke für drei Mitgliedschaftsarten", "B1 bis Dez. 2026, B2 nach Freigabe"],
      ["C", "Anforderungsprofil, danach Recherche und Empfehlung", "C1 bis Dez. 2026"],
    ]);
    const modes = q.structure.parts.flatMap((p) => p.sections.map((s) => [s.key, s.mode, s.estimate]));
    expect(modes).toEqual([
      ["A1", "hours", false],
      ["A2", "days", false],
      ["B1", "flat", false],
      ["B2", "hours", true],
      ["C1", "flat", false],
    ]);
    expect(q.structure.parts[0].sections[1].notes[1]).toBe("**Reisekosten:** Anreise, Unterkunft und Verpflegung trägt der Kunde.");
  });

  it("Array-Positionen: Teile mit „, “ verbunden, letzte Zahl = Menge, Satz aus `satz`", () => {
    expect(bySection("A1")[0]).toMatchObject({ title: "Einrichtung der Veranstaltung, Teilnehmertypen, Registrierungsformular", description: "", quantity: "6", unitCode: "HUR", unitPrice: "80,00" });
    expect(bySection("C1")[0].title).toBe("Workshop zu Zielen, Prozessen und Prioritäten");
  });

  it("Tages-Objekte mit Tagessatz und halben Tagen", () => {
    expect(bySection("A2").map((it) => [it.title, it.quantity, it.unitCode, it.unitPrice])).toEqual([
      ["Mi, 27.01.2027: Anreise und Vorbereitung vor Ort (halber Tag)", "0,5", "DAY", "800,00"],
      ["Do, 28.01.2027: Einsatztag", "1", "DAY", "800,00"],
    ]);
  });

  it("Pauschale ohne Betrag = Stunden × Satz; Richtwerte nicht in der Summe", () => {
    expect(bySection("B1").map((it) => [it.quantity, it.unitCode, it.unitPrice])).toEqual([
      ["3", "HUR", "100,00"],
      ["2", "HUR", "100,00"],
    ]);
    expect(bySection("B2").map((it) => [it.quantity, it.quantityMax, it.estimate])).toEqual([
      ["5", "7", true],
      ["2", "3", true],
    ]);
    const calc = calculate(draftItemsToCalc(q.items.map((it) => ({ ...newItem("0"), ...it }))));
    // A1 13 h × 80 + A2 1,5 × 800 + B1 5 h × 100 + C1 8 h × 100
    expect(calc.net).toBe(1040 + 1200 + 500 + 800);
  });

  it("Konditionen: individuelle und Textbausteine, nicht enthalten mit Einleitung", () => {
    expect(q.structure.conditions[0]).toMatch(/^\*\*Abrechnung:\*\* B1 und C1/);
    expect(q.structure.conditions.slice(1).map((c) => c.match(/^\*\*(.+?):\*\*/)?.[1])).toEqual(["Zahlung", "Umsatzsteuer", "Vertrag", "Datenschutz"]);
    // Baustein aus den Einstellungen (hier Grundbestand); den Platzhalter füllt erst das Dokument
    expect(q.structure.conditions[1]).toBe("**Zahlung:** Zahlbar innerhalb von {zahlungsziel} Tagen nach Rechnungsdatum ohne Abzug.");
    expect(q.structure.conditions[2]).toContain("§ 19 UStG");
    expect(q.structure.notIncludedIntro).toBe("Diese Leistungen biete ich bei Bedarf gesondert an:");
    expect(q.structure.costNotes).toEqual(["Reisekosten kommen nach Beleg hinzu."]);
    // Regelbesteuert: Umsatzsteuer-Baustein folgt den Einstellungen, mit Hinweis
    const regular = parseQuoteYaml(QUOTE_YAML_EXAMPLE, { ...OPTS, smallBusiness: false });
    expect(regular.structure.conditions[2]).toContain("zuzüglich der gesetzlichen Umsatzsteuer");
    expect(regular.warnings.join(" ")).toMatch(/Kleinunternehmer/);
  });

  it("Leistungsangebot: Übersicht, Abschnittsköpfe, Fußzeilen und Kostenübersicht wie im Chat-PDF", () => {
    const p = model(q).proposal!;
    expect(p.heading).toBe("ANGEBOT: EM-A-20261020-0001 / 13. NOVEMBER 2026");
    expect(p.overview.map((o) => [o.key, o.amount, o.estimate])).toEqual([
      ["A", "EUR 2.240,00", null],
      ["B", "EUR 500,00", "zzgl. Richtwert EUR 700,00 bis 1.000,00"],
      ["C", "EUR 800,00", null],
    ]);
    const secs = p.parts.flatMap((x) => x.sections);
    expect(secs.map((s) => [s.key, s.meta, s.footer])).toEqual([
      ["A1", "Stundenkontingent · 80 €/h · Nov. 2026 bis Jan. 2027", ["13 h à 80 €", "EUR 1.040,00"]],
      ["A2", "Tagessatz · 800 €", ["Summe", "EUR 1.200,00"]],
      ["B1", "Pauschale · bis 18.12.2026", ["Pauschale (ca. 5 h)", "EUR 500,00"]],
      ["B2", "Richtwert · 100 €/h · nach Freigabe von B1", ["Richtwert 7 bis 10 h à 100 €", "EUR 700,00 bis 1.000,00"]],
      ["C1", "Pauschale · bis 18.12.2026", ["Pauschale (ca. 8 h)", "EUR 800,00"]],
    ]);
    expect(secs[0].lines[0].value).toBe("6 h");
    expect(secs[1].dayLayout).toBe(true);
    expect(secs[1].lines[0]).toMatchObject({ day: "Mi, 27.01.2027", text: "Anreise und Vorbereitung vor Ort (halber Tag)", value: "EUR 400,00" });
    expect(secs[3].lines[0].value).toBe("5 bis 7 h");
    expect(p.totals).toEqual([{ label: "Gesamt", value: "EUR 3.540,00", strong: true }]);
    expect(p.costs.rows.map((r) => [r.label, r.billing, r.amount])).toEqual([
      ["A1  Vorbereitung", "Dez. 2026 und Feb. 2027", "EUR 1.040,00"],
      ["A2  Einsatz vor Ort", "Feb. 2027", "EUR 1.200,00"],
      ["B1  Klärung und Konzept", "Dez. 2026", "EUR 500,00"],
      ["C1  Anforderungsprofil", "Dez. 2026", "EUR 800,00"],
    ]);
    expect(p.costs.extra).toEqual([{ label: "B2  Umsetzung (Richtwert)", billing: "gesondertes Angebot nach B1", amount: "EUR 700,00 bis 1.000,00" }]);
    expect(p.remarks.map((r) => r.title)).toEqual(["Abrechnung", "Zahlung", "Umsatzsteuer", "Vertrag", "Datenschutz"]);
    expect(p.notIncluded?.items).toHaveLength(2);
    expect(model(q).signoff).toBe("Viele Grüße");
  });

  it("Regelbesteuerung: Übersicht mit Netto, USt und Gesamt", () => {
    const p = model(q, false).proposal!;
    expect(p.totals.map((t) => t.label)).toEqual(["Summe netto", "zzgl. USt 19 %", "Gesamt"]);
    expect(p.totals[2].value).toBe("EUR 4.212,60");
  });

  it("Sätze aus den Einstellungen; unbekannte Sätze und fehlende Mengen als Hinweis", () => {
    const r = parseQuoteYaml(
      `kunde: { kuerzel: ABC }\nteile:\n  - abschnitte:\n      - kennung: X1\n        positionen:\n          - { tag: "Mo", leistung: "Einsatz", menge: 8 }\n          - ["Beratung", 2]\n      - kennung: X2\n        satz: stundensatz_spezial\n        positionen: ["Nur Text"]`,
      OPTS,
    );
    expect(r.items.map((it) => [it.section, it.unitCode, it.unitPrice])).toEqual([
      ["X1", "HUR", "80,00"],
      ["X1", "HUR", "100,00"],
      ["X2", "HUR", "0,00"],
    ]);
    expect(r.structure.parts[0].key).toBe("");
    expect(r.warnings.join(" ")).toMatch(/ohne Menge/);
    expect(r.warnings.join(" ")).toMatch(/stundensatz_spezial/);
  });

  it("lehnt unlesbares YAML und fehlende Kerndaten verständlich ab", () => {
    expect(() => parseQuoteYaml("kunde: [", OPTS)).toThrow(QuoteYamlError);
    expect(() => parseQuoteYaml("teile: []", OPTS)).toThrow(/Kunde fehlt/);
    expect(() => parseQuoteYaml("kunde: { kuerzel: X }", OPTS)).toThrow(/Keine Positionen/);
  });
});

/**
 * Echtes Angebot aus dem Chat (liegt nur lokal in storage/, nicht im Repository): Beträge müssen exakt dem
 * Referenz-PDF entsprechen. Ohne Datei wird der Test übersprungen.
 */
const storage = path.resolve(import.meta.dirname, "../../../storage");
const realYaml = existsSync(storage) ? readdirSync(storage).find((f) => /\.ya?ml$/.test(f)) : undefined;

describe.skipIf(!realYaml)("Referenz-Angebot aus storage/", () => {
  it("ergibt dieselben Beträge wie das Referenz-PDF", () => {
    const q = parseQuoteYaml(readFileSync(path.join(storage, realYaml!), "utf8"), OPTS);
    expect(q.warnings).toEqual([]);
    expect(q.customer.street).not.toBe("");
    expect(q.customer.zip).toMatch(/^\d{5}$/);
    const p = model(q).proposal!;
    const secs = Object.fromEntries(p.parts.flatMap((x) => x.sections).map((s) => [s.key, s.footer]));
    expect(secs).toEqual({
      A1: ["35 h à 80 €", "EUR 2.800,00"],
      A2: ["Summe", "EUR 2.400,00"],
      B1: ["Pauschale (ca. 9 h)", "EUR 900,00"],
      B2: ["Richtwert 11 bis 17 h à 100 €", "EUR 1.100,00 bis 1.700,00"],
      C1: ["Pauschale (ca. 16 h)", "EUR 1.600,00"],
      C2: ["Richtwert 30 bis 40 h à 100 €", "EUR 3.000,00 bis 4.000,00"],
    });
    expect(p.overview.map((o) => [o.key, o.amount, o.estimate])).toEqual([
      ["A", "EUR 5.200,00", null],
      ["B", "EUR 900,00", "zzgl. Richtwert EUR 1.100,00 bis 1.700,00"],
      ["C", "EUR 1.600,00", "zzgl. Richtwert EUR 3.000,00 bis 4.000,00"],
    ]);
    expect(p.totals[0].value).toBe("EUR 7.700,00");
    expect(p.remarks.map((r) => r.title)).toEqual(["Abrechnung", "Zugänge", "Zahlung", "Umsatzsteuer", "Vertrag", "Datenschutz"]);
    expect(p.notIncluded?.items).toHaveLength(5);
  });
});
