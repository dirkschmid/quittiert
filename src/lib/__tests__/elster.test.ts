import { describe, expect, it } from "vitest";
import { TAX_STATES, toElsterTaxNumber } from "../elster/tax-number";
import { encodeLatin9, supplierText, ustvaFields, ustvaFileName, ustvaPeriodCode, ustvaUploadXml } from "../elster/ustva-upload";
import { monthPeriod, quarterPeriod } from "../periods";

/** Testnummern aus der ELSTER-Tabelle „Standardschema der Länder“ und „vereinheitlichtes Bundesschema“ */
const OFFICIAL: [string, string, string][] = [
  ["BW", "66815/08156", "2866081508156"],
  ["BY", "198/815/08152", "9198081508152"],
  ["BE", "97/815/08154", "1197081508154"],
  ["BB", "098/815/08157", "3098081508157"],
  ["HB", "97 123 01233", "2497012301233"],
  ["HH", "93/815/08150", "2293081508150"],
  ["HE", "053 815 08158", "2653081508158"],
  ["MV", "098/815/08157", "4098081508157"],
  ["NI", "88/815/08158", "2388081508158"],
  ["NW", "400/8150/8159", "5400081508159"],
  ["RP", "99/815/08152", "2799081508152"],
  ["SL", "096/815/08187", "1096081508187"],
  ["SN", "248/815/08156", "3248081508156"],
  ["ST", "198/815/08152", "3198081508152"],
  ["SH", "38/815/08154", "2138081508154"],
  ["TH", "198/815/08152", "4198081508152"],
];

describe("Steuernummer im ELSTER-Format", () => {
  it("rechnet die Testnummern aller Länder wie ELSTER um", () => {
    expect(OFFICIAL.map(([s]) => s).sort()).toEqual(TAX_STATES.map((s) => s.code).sort());
    for (const [state, local, elster] of OFFICIAL) expect(toElsterTaxNumber(local, state), state).toEqual({ ok: true, value: elster });
  });

  it("nimmt die 13 Ziffern aus Mein ELSTER direkt, wenn sie zum Land passen", () => {
    expect(toElsterTaxNumber("9198 0815 08152", "BY")).toEqual({ ok: true, value: "9198081508152" });
    expect(toElsterTaxNumber("9198081508152", "NW").ok).toBe(false);
  });

  it("Hessen auch ohne führende 0", () => {
    expect(toElsterTaxNumber("53 815 08158", "HE")).toEqual({ ok: true, value: "2653081508158" });
  });

  it("erkennt eine Nummer aus dem falschen Land", () => {
    // Sachsen beginnt mit 2, Sachsen-Anhalt mit 1
    expect(toElsterTaxNumber("198/815/08152", "SN").ok).toBe(false);
    // Bayern hat elf Ziffern, Berlin zehn
    const r = toElsterTaxNumber("97/815/08154", "BY");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/Bayern.*198\/815\/08152/);
  });

  it("meldet fehlende Angaben", () => {
    expect(toElsterTaxNumber("198/815/08152", null)).toEqual({ ok: false, message: "Bundesland des Finanzamts fehlt." });
    expect(toElsterTaxNumber("", "BY")).toEqual({ ok: false, message: "Steuernummer fehlt." });
  });
});

const line = (key: string, amount: number) => ({ key, ref: key, label: key, amount, copyValue: "", entries: [] });

describe("Datei für den XML-Import in Mein ELSTER", () => {
  const input = {
    period: monthPeriod(2026, 9),
    taxNumber13: "9198081508152",
    supplier: { name: "Müller Design „Nord“ · Studio", street: "Hauptstraße 1", zip: "80331", city: "München" },
    correction: false,
    createdOn: "2026-11-02",
    vat: { lines: [line("kz81", 2900), line("kz86", 0), line("kz21", 1200), line("kz66", 173.55)], payable: 377.45 },
  };

  it("Zeitraum: Monate 01 bis 12, Quartale 41 bis 44", () => {
    expect(ustvaPeriodCode(monthPeriod(2026, 0))).toBe("01");
    expect(ustvaPeriodCode(monthPeriod(2026, 11))).toBe("12");
    expect(ustvaPeriodCode(quarterPeriod(2026, 3))).toBe("43");
    expect(ustvaFileName(quarterPeriod(2026, 3), true)).toBe("UStVA_2026-Q3_Berichtigung.xml");
    expect(ustvaFileName(monthPeriod(2026, 9), false)).toBe("UStVA_2026-10.xml");
  });

  it("Kennziffern aufsteigend, Grundlagen in vollen Euro, Steuer mit Punkt, Nullen weggelassen", () => {
    expect(ustvaFields(input.vat)).toEqual([
      { kz: 21, value: "1200" },
      { kz: 66, value: "173.55" },
      { kz: 81, value: "2900" },
      { kz: 83, value: "377.45" },
    ]);
    // Erstattung: Kz 83 negativ, auch ohne Umsätze immer vorhanden
    expect(ustvaFields({ lines: [line("kz46", 100), line("kz47", 19.1), line("kz66", 0), line("kz67", 19.1)], payable: 0 })).toEqual([
      { kz: 46, value: "100" },
      { kz: 47, value: "19.10" },
      { kz: 67, value: "19.10" },
      { kz: 83, value: "0.00" },
    ]);
    expect(ustvaFields({ lines: [line("kz81", 0), line("kz66", 40)], payable: -40 })).toEqual([
      { kz: 66, value: "40.00" },
      { kz: 83, value: "-40.00" },
    ]);
  });

  it("enthält nur die Nutzdaten, ohne ELSTER-Umschlag", () => {
    const xml = ustvaUploadXml(input);
    expect(xml.startsWith('<?xml version="1.0" encoding="ISO-8859-15" standalone="no"?>\n<Anmeldungssteuern xmlns="http://finkonsens.de/elster/elsteranmeldung/ustva/v2026" version="2026">')).toBe(true);
    expect(xml).not.toMatch(/<Elster|TransferHeader|Testmerker|Nutzdatenblock/);
    expect(xml).toContain("<Erstellungsdatum>20261102</Erstellungsdatum>");
    expect(xml).toContain(
      "<Jahr>2026</Jahr>\n<Zeitraum>10</Zeitraum>\n<Steuernummer>9198081508152</Steuernummer>\n<Kz09>74931</Kz09>\n<Kz21>1200</Kz21>\n<Kz66>173.55</Kz66>\n<Kz81>2900</Kz81>\n<Kz83>377.45</Kz83>\n</Umsatzsteuervoranmeldung>",
    );
    expect(xml).not.toContain("Kz10");
    expect(ustvaUploadXml({ ...input, correction: true })).toContain("<Kz09>74931</Kz09>\n<Kz10>1</Kz10>\n<Kz21>");
  });

  it("Datenlieferant ohne typografische Zeichen, gekürzt und maskiert", () => {
    const xml = ustvaUploadXml({ ...input, supplier: { ...input.supplier, name: "A & B <Agentur> für richtig lange Firmennamen mit Zusatz" } });
    expect(xml).toContain("<Name>A &amp; B &lt;Agentur&gt; für richtig lange Firmennamen</Name>");
    expect(supplierText("Müller Design „Nord“ · Studio")).toBe('Müller Design "Nord" - Studio');
    expect(supplierText("Emoji 🙂 und € bleibt")).toBe("Emoji und € bleibt");
    expect(supplierText("Studio\u202fNord\u00a0GmbH")).toBe("Studio Nord GmbH");
  });

  it("schreibt ISO-8859-15: Umlaute und Euro-Zeichen als ein Byte", () => {
    expect([...encodeLatin9("ü€ß")]).toEqual([0xfc, 0xa4, 0xdf]);
    const bytes = encodeLatin9(ustvaUploadXml(input));
    expect(bytes).toContain(0xfc);
    expect(new TextDecoder("iso-8859-15").decode(bytes)).toContain("<Name>Müller Design \"Nord\" - Studio</Name>");
  });

  it("lehnt eine Steuernummer im Landesformat ab", () => {
    expect(() => ustvaUploadXml({ ...input, taxNumber13: "198/815/08152" })).toThrow(/13-stellig/);
  });
});
