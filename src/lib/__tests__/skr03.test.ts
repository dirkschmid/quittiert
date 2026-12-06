import { describe, expect, it } from "vitest";
import { COMMON_ACCOUNTS, EXPENSE_ACCOUNTS, MORE_ACCOUNTS, accountLabel, canonicalAccount, suggestAccount, suggestAccountWithReason } from "../skr03";

describe("Kategorien", () => {
  it("zeigt rund 12 häufige Kategorien, jede mit Beispielsatz, ohne Doppel", () => {
    expect(COMMON_ACCOUNTS.length).toBeGreaterThanOrEqual(10);
    expect(COMMON_ACCOUNTS.length).toBeLessThanOrEqual(13);
    for (const a of [...COMMON_ACCOUNTS, ...MORE_ACCOUNTS]) expect(a.example, a.code).toBeTruthy();
    const codes = EXPENSE_ACCOUNTS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("Wareneinkauf und seltene Konten liegen unter „Weitere“", () => {
    const more = MORE_ACCOUNTS.map((a) => a.code);
    expect(more).toEqual(expect.arrayContaining(["3400", "3300", "4900"]));
    expect(COMMON_ACCOUNTS.map((a) => a.code)).not.toContain("3400");
  });

  it("4925 ist mit 4920 zusammengelegt: nicht wählbar, alter Name bleibt, Auswertung zählt als 4920", () => {
    expect([...COMMON_ACCOUNTS, ...MORE_ACCOUNTS].map((a) => a.code)).not.toContain("4925");
    expect(accountLabel("4925")).toBe("Telefon & Internet");
    expect(canonicalAccount("4925")).toBe("4920");
    expect(canonicalAccount("4930")).toBe("4930");
  });
});

describe("Vorschlag mit Begründung", () => {
  it("nennt Lieferant oder Wort im Belegtext", () => {
    expect(suggestAccountWithReason("Rechnung Creative Cloud", "Adobe Systems Software Ireland")).toEqual({ code: "4964", term: "Adobe", source: "supplier" });
    expect(suggestAccountWithReason("2 Nächte Hotel am Markt", "Am Markt GmbH")).toEqual({ code: "4670", term: "Hotel", source: "text" });
    expect(suggestAccount("Präsentkorb Weihnachten", "Feinkost Müller")).toBe("4630");
    // „Präsentation“ ist kein Geschenk
    expect(suggestAccount("Präsentationsmappe A4", "Druckerei Weber")).not.toBe("4630");
  });

  it("„apple“ allein schlägt keine Geräte mehr vor", () => {
    expect(suggestAccount("iCloud+ 200 GB", "Apple Distribution International")).toBe("4964");
    expect(suggestAccount("Apple Music", "Apple")).toBeNull();
  });

  it("Geräte nur bis 800 € netto", () => {
    expect(suggestAccount("Monitor 27 Zoll", "Elektro GmbH", 499)).toBe("0480");
    expect(suggestAccount("Monitor 27 Zoll", "Elektro GmbH", 800)).toBe("0480");
    expect(suggestAccount("MacBook Pro 14", "Elektro GmbH", 1899)).toBeNull();
  });

  it("private Versicherungen bekommen keinen Vorschlag, betriebliche schon", () => {
    expect(suggestAccount("Beitrag Berufshaftpflicht", "Hiscox")).toBe("4360");
    expect(suggestAccount("Beitrag private Krankenversicherung", "Allianz")).toBeNull();
    expect(suggestAccount("Hausratversicherung Jahresbeitrag", "AXA")).toBeNull();
  });
});
