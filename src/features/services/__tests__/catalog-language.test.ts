import { describe, expect, it } from "vitest";
import { catalogText, localizeCatalog, swapCatalogLanguage } from "../catalog-language";

const workshop = { title: "Workshop", description: "Halbtag vor Ort", titleEn: "Workshop (half day)", descriptionEn: "Half day on site" };
const nurDeutsch = { title: "Konzeption", description: null, titleEn: "", descriptionEn: null };
const item = (title: string, description = "") => ({ key: title, title, description });

describe("Leistungskatalog in der Sprache des Dokuments", () => {
  it("Englisch nimmt die englische Fassung, ohne sie die deutsche", () => {
    expect(catalogText(workshop, "EN")).toEqual({ title: "Workshop (half day)", description: "Half day on site" });
    expect(catalogText(workshop, "DE")).toEqual({ title: "Workshop", description: "Halbtag vor Ort" });
    expect(catalogText(nurDeutsch, "EN")).toEqual({ title: "Konzeption", description: null });
    expect(localizeCatalog([workshop, nurDeutsch], "EN").map((s) => s.title)).toEqual(["Workshop (half day)", "Konzeption"]);
  });

  it("Sprachwechsel tauscht unveränderte Katalog-Positionen, angepasste bleiben", () => {
    const items = [item("Workshop", "Halbtag vor Ort"), item("Workshop", "Ganzer Tag"), item("Eigene Position")];
    const en = swapCatalogLanguage(items, [workshop, nurDeutsch], "DE", "EN");
    expect(en.map((i) => [i.title, i.description])).toEqual([
      ["Workshop (half day)", "Half day on site"],
      ["Workshop", "Ganzer Tag"],
      ["Eigene Position", ""],
    ]);
    expect(en[0].key).toBe("Workshop");
    // und zurück
    expect(swapCatalogLanguage(en, [workshop], "EN", "DE")[0]).toMatchObject({ title: "Workshop", description: "Halbtag vor Ort" });
  });

  it("ohne englische Fassungen bleibt alles, wie es ist", () => {
    const items = [item("Konzeption")];
    expect(swapCatalogLanguage(items, [nurDeutsch], "DE", "EN")).toBe(items);
  });
});
