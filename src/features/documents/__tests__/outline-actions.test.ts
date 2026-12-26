import { expect, test } from "vitest";
import { outlineActions } from "../editor/outline-actions";
import { type DocumentStructure, EMPTY_STRUCTURE, newPart, newSection } from "../structure";
import { newItem } from "../types";

const structure = (): DocumentStructure => ({ ...EMPTY_STRUCTURE, parts: [{ ...newPart("A"), sections: [newSection("A1"), newSection("A2")] }] });
const items = [
  { ...newItem("19"), title: "Konzept", section: "A1" },
  { ...newItem("19"), title: "Wartung", section: "A2" },
];
function run(change: (a: ReturnType<typeof outlineActions>) => unknown, s: DocumentStructure | null = structure()) {
  const calls: Parameters<Parameters<typeof outlineActions>[2]>[] = [];
  const result = change(outlineActions(s, items, (...x) => void calls.push(x)));
  return { result, calls, parts: calls[0]?.[0].parts ?? [], items: calls[0]?.[1] ?? [] };
}

test("Neuer Abschnitt und Teil nennen ihre Stelle", () => {
  const section = run((a) => a.addSection(0));
  expect([section.result, section.parts[0].sections.length]).toEqual([2, 3]);
  const part = run((a) => a.addPart());
  expect([part.result, part.parts.length, part.parts[1].sections.length]).toEqual([1, 2, 1]);
});

test("Art ändern betrifft nur die Positionen dieses Abschnitts", () => {
  const r = run((a) => a.setKind(0, 1, "option"));
  expect(r.parts[0].sections.map((s) => s.option)).toEqual([false, true]);
  expect(r.items.map((it) => it.estimate)).toEqual([false, true]);
});

test("Ändern und Entfernen lassen den Rest stehen, ohne Gliederung passiert nichts", () => {
  expect(run((a) => a.setSection(0, 1, { title: "Betreuung" })).parts[0].sections.map((s) => s.title)).toEqual(["", "Betreuung"]);
  expect(run((a) => a.removeSection(0, 0)).parts[0].sections.map((s) => s.key)).toEqual(["A2"]);
  expect(run((a) => a.removePart(0)).parts).toEqual([]);
  expect(run((a) => a.addPart(), null).calls).toEqual([]);
});
