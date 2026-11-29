import { describe, expect, it } from "vitest";
import { catalogMatch, groupByCategory } from "../categories";

describe("Leistungen nach Kategorie", () => {
  it("ohne Kategorien eine einzige Gruppe", () => {
    expect(groupByCategory([{ id: "a" }, { id: "b", category: null }]).map((g) => g.name)).toEqual(["Leistungskatalog"]);
    expect(groupByCategory([])).toEqual([]);
  });

  it("Kategorien alphabetisch, „Ohne Kategorie“ zuletzt, Reihenfolge innerhalb bleibt", () => {
    const groups = groupByCategory([
      { id: "1", category: "Hosting" },
      { id: "2", category: null },
      { id: "3", category: "Beratung" },
      { id: "4", category: "Hosting" },
    ]);
    expect(groups.map((g) => [g.name, g.items.map((i) => i.id)])).toEqual([
      ["Beratung", ["3"]],
      ["Hosting", ["1", "4"]],
      ["Ohne Kategorie", ["2"]],
    ]);
  });
});

describe("Suche im Katalog", () => {
  const workshop = "Workshop (Tagessatz) Vor-Ort-Workshop inkl. Vorbereitung Beratung";
  const hosting = "Managed Hosting Monatliche Betreuung & Updates ";
  it("findet ganze Wortteile, keine verstreuten Buchstaben", () => {
    expect(catalogMatch(workshop, "hosting")).toBe(0);
    expect(catalogMatch(hosting, "hosting")).toBeGreaterThan(0);
    expect(catalogMatch(hosting, "HOST updates")).toBeGreaterThan(0);
    expect(catalogMatch(workshop, "beratung")).toBeGreaterThan(0); // Kategorie
  });
  it("Treffer am Anfang der Bezeichnung zuerst", () => {
    expect(catalogMatch("Workshop (Tagessatz)", "work")).toBeGreaterThan(catalogMatch("Konzeption Workshop", "work"));
  });
});
