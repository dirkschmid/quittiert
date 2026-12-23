import { describe, expect, it } from "vitest";
import { EMPTY_STRUCTURE, newPart, newSection, normalizeOutline, sectionKind, withSectionKind, type DocumentStructure } from "../structure";

const item = (section: string, title = section) => ({ title, section, estimate: false, quantityMax: "" });
const outline = (...parts: string[][]): DocumentStructure => ({
  ...EMPTY_STRUCTURE,
  parts: parts.map((secs, i) => ({ ...newPart(String.fromCharCode(65 + i)), sections: secs.map((k) => newSection(k)) })),
});

describe("normalizeOutline", () => {
  it("vergibt Kennungen aus der Reihenfolge und nimmt die Positionen mit", () => {
    // B wurde vor A geschoben, Abschnitte haben alte Kennungen
    const s = { ...EMPTY_STRUCTURE, parts: [{ ...newPart("B"), sections: [newSection("B1")] }, { ...newPart("A"), sections: [newSection("A1"), newSection("A2")] }] };
    const r = normalizeOutline(s, [item("A2", "x"), item("B1", "y"), item("A1", "z")]);
    expect(r.structure.parts.map((p) => [p.key, p.sections.map((x) => x.key)])).toEqual([["A", ["A1"]], ["B", ["B1", "B2"]]]);
    expect(r.items.map((i) => [i.title, i.section])).toEqual([["y", "A1"], ["z", "B1"], ["x", "B2"]]);
  });

  it("Positionen ohne Abschnitt stehen vorn, Verweise auf gelöschte Abschnitte werden gelöst", () => {
    const r = normalizeOutline(outline(["A1"]), [item("A1", "a"), item("", "frei"), item("C9", "weg")]);
    expect(r.items.map((i) => [i.title, i.section])).toEqual([["frei", ""], ["weg", ""], ["a", "A1"]]);
  });

  it("ein einzelner Teil ohne Kennung bleibt ohne, seine Abschnitte heißen A1 …", () => {
    const s = { ...EMPTY_STRUCTURE, parts: [{ ...newPart(""), sections: [newSection("X"), newSection("Y")] }] };
    const r = normalizeOutline(s, [item("Y")]);
    expect(r.structure.parts[0].key).toBe("");
    expect(r.structure.parts[0].sections.map((x) => x.key)).toEqual(["A1", "A2"]);
    expect(r.items[0].section).toBe("A2");
  });
});

describe("normalizeOutline in Rechnungen", () => {
  const quote = { reserved: ["A", "A1", "A2", "B", "B1", "B2", "B3"] };
  const invoice = { ...EMPTY_STRUCTURE, parts: [{ ...newPart("B"), sections: [newSection("B2")] }] };
  const keys = (s: DocumentStructure) => s.parts.map((p) => [p.key, p.sections.map((x) => x.key)]);

  it("Teilrechnung nur mit B2 behält B2, auch mit einer zusätzlichen Position", () => {
    const r = normalizeOutline(invoice, [item("B2", "Konzept"), item("", "Bahnfahrt")], quote);
    expect(keys(r.structure)).toEqual([["B", ["B2"]]]);
    expect(r.items.map((i) => [i.title, i.section])).toEqual([["Bahnfahrt", ""], ["Konzept", "B2"]]);
  });

  it("neue Abschnitte und Teile bekommen Kennungen, die im Angebot nicht vorkommen", () => {
    const [t1, t2, t3, t4] = ["neu1", "neu2", "neu3", "neu4"];
    const s = { ...invoice, parts: [{ ...invoice.parts[0], sections: [newSection("B2"), newSection(t1), newSection(t2)] }, { ...newPart(t3), sections: [newSection(t4)] }] };
    const r = normalizeOutline(s, [item(t1, "x"), item(t4, "y")], quote);
    expect(keys(r.structure)).toEqual([["B", ["B2", "B4", "B5"]], ["C", ["C1"]]]);
    expect(r.items.map((i) => [i.title, i.section])).toEqual([["x", "B4"], ["y", "C1"]]);
  });

  it("ein Teil ohne Kennung bleibt ohne, umsortieren ändert keine Kennung", () => {
    const s = { ...EMPTY_STRUCTURE, parts: [{ ...newPart(""), sections: [newSection("A3"), newSection("A2")] }] };
    expect(keys(normalizeOutline(s, [], { reserved: ["A1", "A2", "A3"] }).structure)).toEqual([["", ["A3", "A2"]]]);
  });
});

describe("withSectionKind", () => {
  const sec = newSection("A1");
  const items = [item("A1"), { ...item("A2"), estimate: true }];

  it("Richtwert, Option und laufend zählen nicht zur Summe, fest schon", () => {
    for (const kind of ["richtwert", "option", "recurring"] as const) {
      const r = withSectionKind(sec, items, kind);
      expect(sectionKind(r.section)).toBe(kind);
      expect(r.items[0].estimate).toBe(true);
      expect(r.items[1].estimate).toBe(true); // anderer Abschnitt bleibt
    }
    const fest = withSectionKind({ ...sec, estimate: true, condition: "x", amountMax: 900 }, [{ ...item("A1"), estimate: true, quantityMax: "7" }], "fest");
    expect(sectionKind(fest.section)).toBe("fest");
    expect([fest.section.condition, fest.section.amountMax, fest.items[0].estimate, fest.items[0].quantityMax]).toEqual(["", null, false, ""]);
  });

  it("laufend bekommt monatlich als Takt, Option behält einen Takt", () => {
    expect(withSectionKind(sec, [], "recurring").section.cycle).toBe("MONTH");
    expect(withSectionKind({ ...sec, cycle: "YEAR" }, [], "option").section.cycle).toBe("YEAR");
    expect(withSectionKind({ ...sec, cycle: "YEAR", inAdvance: true }, [], "fest").section).toMatchObject({ cycle: "", inAdvance: false });
  });
});
