import { describe, expect, it } from "vitest";
import { BADGE_META, badgeSpoken, badgeText } from "../badges";
import { allNav, mobileTabs, moreNavGroups, navGroups } from "@/config/navigation";

describe("badgeText", () => {
  it("zeigt kleine Zahlen unverändert", () => {
    expect(badgeText(1)).toBe("1");
    expect(badgeText(99)).toBe("99");
  });
  it("deckelt ab 100", () => {
    expect(badgeText(100)).toBe("99+");
    expect(badgeText(1234)).toBe("99+");
  });
});

describe("badgeSpoken", () => {
  it("nennt Zahl und Bedeutung", () => {
    expect(badgeSpoken("overdue", 3)).toBe("3 überfällig");
    expect(badgeSpoken("inbox", 2)).toBe("2 zu prüfen");
    expect(badgeSpoken("bank", 4)).toBe("4 offen");
  });
});

describe("Menükonfiguration", () => {
  it("jeder Zähler hat eine Bedeutung", () => {
    for (const item of allNav) if (item.badge) expect(BADGE_META[item.badge]).toBeDefined();
  });
  it("jeder Menüpunkt kommt genau einmal vor", () => {
    const hrefs = navGroups.flatMap((g) => g.items.map((i) => i.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it("Handy: Tabs und „Mehr“ decken zusammen alle Seiten ab, ohne Doppelung", () => {
    const tabs = mobileTabs.map((t) => t.item.href);
    const more = moreNavGroups.flatMap((g) => g.items.map((i) => i.href));
    expect(tabs.filter((h) => more.includes(h))).toEqual([]);
    // Verglichen mit dem Menü: allNav enthält zusätzlich Seiten ohne Menüpunkt (Fahrten, Vorlagen) für die Befehlspalette
    expect([...tabs, ...more].sort()).toEqual(navGroups.flatMap((g) => g.items.map((i) => i.href)).sort());
  });
});
