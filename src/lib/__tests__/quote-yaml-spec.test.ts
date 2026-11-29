import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseQuoteYaml, type ParseOptions } from "../quote-yaml";
import { QUOTE_YAML_EXAMPLE_V2, quoteYamlDocs } from "../quote-yaml-spec";

const OPTS: ParseOptions = {
  rates: { stundensatz: 90, stundensatz_event: 80, stundensatz_beratung: 100, tagessatz: 800 },
  paymentTermDays: 14,
  smallBusiness: true,
  firstPerson: true,
};
const DOC = join(process.cwd(), "docs", "angebot-yaml.md");

describe("Formatbeschreibung (Format 2)", () => {
  it("das Beispiel wird ohne Hinweise und Fehler importiert", () => {
    const q = parseQuoteYaml(QUOTE_YAML_EXAMPLE_V2, OPTS);
    expect(q.warnings).toEqual([]);
    expect(q.structure.parts.map((p) => p.title)).toEqual(["Jahrestagung 2027", "Digitaler Mitgliedsantrag", "Betreuung"]);
    // 13 h × 80 + 2,5 Tage × 800 + 900 verbindlich; Umsetzung 1.100 bis 1.700 Richtwert; Betreuung 200 € pro Monat optional
    expect(q.summary).toMatchObject({ fixed: 1040 + 2000 + 900, estMin: 1100, estMax: 1700 });
    expect(q.summary.options).toEqual([{ key: "C1", title: "Betreuung und Wartung", amount: 200, cycle: "MONTH" }]);
  });

  it("docs/angebot-yaml.md ist aus der Beschreibung erzeugt (UPDATE_DOCS=1 schreibt sie neu)", () => {
    if (process.env.UPDATE_DOCS) writeFileSync(DOC, quoteYamlDocs());
    expect(readFileSync(DOC, "utf8")).toBe(quoteYamlDocs());
  });
});
