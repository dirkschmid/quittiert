import { describe, expect, it } from "vitest";
import { load } from "js-yaml";
import { draftToYaml } from "../document-yaml";
import { parseQuoteYaml, type ParseOptions, type YamlQuote } from "../quote-yaml";
import { QUOTE_YAML_SPEC } from "../quote-yaml-spec";
import { DEFAULT_CONDITION_BLOCKS } from "@/features/conditions/blocks";
import { EMPTY_BUYER, newItem, type DocumentDraft } from "@/features/documents/types";

const OPTS: ParseOptions = { rates: { stundensatz: 95, stundensatz_event: 80, stundensatz_beratung: 100, tagessatz: 800 }, paymentTermDays: 14, smallBusiness: true };

/** Import-Ergebnis → Entwurf (wie importYamlQuote, ohne Datenbank) */
const toDraft = (q: YamlQuote): DocumentDraft => ({
  type: q.kind,
  customerId: null,
  buyer: { ...EMPTY_BUYER, name: q.customer.name, contact: q.customer.contact, street: q.customer.street, zip: q.customer.zip, city: q.customer.city },
  templateId: null,
  issueDate: q.issueDate,
  serviceDateStart: q.servicePeriod?.start ?? "",
  serviceDateEnd: q.servicePeriod?.end ?? "",
  dueDate: "",
  validUntil: q.validUntil,
  subject: q.subject,
  introText: q.introText,
  closingText: q.closingText,
  items: q.items.map((it) => ({ ...newItem("0"), ...it })),
  leitwegId: "",
  buyerReference: "",
  purchaseOrderReference: "",
  salesOrderReference: "",
  contractReference: "",
  paymentTermsText: "",
  paymentMeansCode: "58",
  paymentReference: "",
  taxExemptionReason: "",
  structure: q.structure,
  language: "DE",
  addressForm: "SIE",
});
const shape = (q: YamlQuote) => ({
  items: q.items.map((it) => [it.section, it.title, it.quantity, it.quantityMax, it.unitCode, it.unitPrice.replace(/,00$/, ""), it.estimate, it.description]),
  parts: q.structure.parts.map((p) => [p.key, p.title, p.summary, p.sections.map((s) => [s.key, s.title, s.estimate, s.option, s.cycle, s.invoiceInterval, s.inAdvance, s.amountMax, s.condition, s.period, s.billing, s.notes, s.result])]),
  lists: [q.structure.salutation, q.structure.conditions, q.structure.costNotes, q.structure.notIncluded],
  head: [q.kind, q.subject, q.introText, q.issueDate],
});

describe("Als YAML kopieren", () => {
  it("das Beispiel aus der Formatbeschreibung übersteht Hin- und Rückweg unverändert", () => {
    const example = QUOTE_YAML_SPEC.match(/```yaml\n([\s\S]+?)```/)![1];
    const first = parseQuoteYaml(example, OPTS);
    const { yaml, warnings } = draftToYaml(toDraft(first), { blocks: DEFAULT_CONDITION_BLOCKS, customerShortCode: "VMU" });
    expect(warnings).toEqual([]);
    const second = parseQuoteYaml(yaml, OPTS);
    expect(shape(second)).toEqual(shape(first));
    expect((load(yaml) as { format: number }).format).toBe(3);
  });

  it("einfaches Angebot: positionen, Spanne, unveränderte Bausteine als Kürzel, geänderte als Text", () => {
    const q = parseQuoteYaml(
      `format: 3
kunde: { name: Test GmbH }
datum: 2026-11-21
positionen:
  - { leistung: Konzept, pauschale: 900 }
  - { leistung: Umsetzung, stunden: 5-7, preis: 95 }
konditionen:
  bausteine: [zahlung]
  individuell: ["**Mitwirkung:** angepasst"]
`,
      OPTS,
    );
    const { yaml } = draftToYaml(toDraft(q), { blocks: DEFAULT_CONDITION_BLOCKS });
    expect(yaml).toContain("bausteine:\n    - zahlung");
    expect(yaml).toContain("**Mitwirkung:** angepasst");
    expect(shape(parseQuoteYaml(yaml, OPTS))).toEqual(shape(q));
  });

  it("Rechnung mit Bezug: abschnitt je Position, Monat als 2026-11", () => {
    const q = parseQuoteYaml(
      `format: 3
art: rechnung
kunde: { kuerzel: VMU }
bezug: { angebot: A-1 }
leistungszeitraum: 2026-11
positionen:
  - { abschnitt: A1, leistung: Einrichtung, stunden: 6.5, preis: 80 }
`,
      OPTS,
    );
    const { yaml } = draftToYaml(toDraft(q), { customerShortCode: "VMU", sourceNumber: "A-1" });
    expect(yaml).toMatch(/leistungszeitraum: 2026-11/);
    expect(yaml).toMatch(/abschnitt: A1/);
    expect(shape(parseQuoteYaml(yaml, OPTS))).toEqual(shape(q));
  });
});
