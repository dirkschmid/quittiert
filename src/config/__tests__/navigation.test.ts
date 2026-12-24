import { describe, expect, it } from "vitest";
import { allNav, isNavActive, mobileTabs, moreNavGroups, navGroups } from "../navigation";

const active = (pathname: string) => navGroups.flatMap((g) => g.items).filter((i) => isNavActive(pathname, i)).map((i) => i.title);

describe("Menü", () => {
  it("Gruppen und Reihenfolge nach Arbeitsablauf, elf Punkte", () => {
    expect(navGroups.map((g) => [g.label, g.items.map((i) => i.title)])).toEqual([
      ["Tagesgeschäft", ["Dashboard", "Angebote", "Rechnungen", "Belege", "Zeiterfassung"]],
      ["Geld", ["Bankabgleich", "Berichte"]],
      ["Stammdaten", ["Kunden", "Projekte"]],
      ["Konfiguration", ["Einstellungen", "Hilfe"]],
    ]);
  });

  it("genau ein Punkt ist aktiv, auch auf Seiten ohne eigenen Menüpunkt", () => {
    expect(active("/")).toEqual(["Dashboard"]);
    expect(active("/fahrten")).toEqual(["Belege"]);
    expect(active("/homeoffice")).toEqual(["Belege"]);
    expect(active("/belege/abc")).toEqual(["Belege"]);
    expect(active("/vorlagen")).toEqual(["Einstellungen"]);
    expect(active("/vorlagen/xyz")).toEqual(["Einstellungen"]);
    expect(active("/einstellungen/system")).toEqual(["Einstellungen"]);
    expect(active("/projekte/p1")).toEqual(["Projekte"]);
    expect(active("/kunden/k1")).toEqual(["Kunden"]);
    // Präfix allein reicht nicht: /fahrtenbuch wäre nicht Belege
    expect(active("/fahrtenbuch")).toEqual([]);
  });

  it("die Befehlspalette findet auch Fahrten und Layouts", () => {
    const titles = allNav.map((i) => i.title);
    expect(titles).toContain("Fahrten");
    expect(titles).toContain("Layouts");
    expect(new Set(allNav.map((i) => i.href)).size).toBe(allNav.length);
  });

  it("Handy: drei Tabs, alles andere unter „Mehr“ ohne Doppelung", () => {
    const tabs = mobileTabs.map((t) => t.item.href);
    const more = moreNavGroups.flatMap((g) => g.items.map((i) => i.href));
    expect(tabs).toEqual(["/", "/angebote", "/rechnungen"]);
    expect(more.filter((h) => tabs.includes(h))).toEqual([]);
    expect(more).toContain("/projekte");
  });
});
