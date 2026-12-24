import { describe, expect, it } from "vitest";
import { movePart, moveSection, sectionToPart, stepSection } from "../editor/desktop/outline-steps";
import { EMPTY_STRUCTURE, newPart, newSection } from "../structure";

const structure = { ...EMPTY_STRUCTURE, parts: [{ ...newPart("A"), sections: ["A1", "A2", "A3"].map(newSection) }, { ...newPart("B"), sections: ["B1"].map(newSection) }] };
const keys = (s: typeof structure) => s.parts.map((p) => [p.key, ...p.sections.map((x) => x.key)].join(" "));

describe("Gliederung am großen Bildschirm ordnen", () => {
  it("Abschnitt ziehen: nach unten hinter das Ziel, nach oben davor", () => {
    expect(keys(moveSection(structure, "A1", "A3"))).toEqual(["A A2 A3 A1", "B B1"]);
    expect(keys(moveSection(structure, "A3", "A1"))).toEqual(["A A3 A1 A2", "B B1"]);
    expect(keys(moveSection(structure, "A1", "B1"))).toEqual(["A A2 A3", "B A1 B1"]);
  });

  it("auf einen Teil gezogen steht der Abschnitt dort am Ende", () => {
    expect(keys(sectionToPart(structure, "A1", 1))).toEqual(["A A2 A3", "B B1 A1"]);
  });

  it("Pfeile gehen am Rand in den Nachbarteil und enden an den äußeren Rändern", () => {
    expect(keys(stepSection(structure, "A3", 1))).toEqual(["A A1 A2", "B A3 B1"]);
    expect(keys(stepSection(structure, "B1", -1))).toEqual(["A A1 A2 A3 B1", "B"]);
    expect(stepSection(structure, "A1", -1)).toBe(structure);
    expect(stepSection(structure, "B1", 1)).toBe(structure);
  });

  it("Teile tauschen, das Original bleibt unverändert", () => {
    expect(keys(movePart(structure, 0, 1))).toEqual(["B B1", "A A1 A2 A3"]);
    expect(movePart(structure, 0, 2)).toBe(structure);
    expect(keys(structure)).toEqual(["A A1 A2 A3", "B B1"]);
  });
});
