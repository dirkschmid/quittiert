import { describe, expect, it } from "vitest";
import { suggestAccountWithReason } from "../skr03";
import { buildSupplierIndex, historyReason, suggestFromHistory, supplierKey, type SupplierHistoryEntry } from "../supplier-history";

const e = (account: string, date: string, taxRate: number | null = 19, occasion: string | null = null): SupplierHistoryEntry => ({ account, date, taxRate, occasion });

describe("Lieferanten-Schlüssel", () => {
  it("ignoriert Groß/klein, Satzzeichen, Umlaute und Rechtsformen", () => {
    expect(supplierKey("Adobe Systems Software Ireland Ltd")).toBe(supplierKey("ADOBE SYSTEMS SOFTWARE IRELAND LIMITED"));
    expect(supplierKey("Büromarkt Böttcher AG")).toBe(supplierKey("Buromarkt Bottcher"));
    expect(supplierKey("Muster GmbH & Co. KG")).toBe("muster");
    expect(supplierKey("betahaus | Berlin")).toBe("betahaus berlin");
  });

  it("verschiedene Firmen bleiben verschieden, reine Rechtsform ergibt keinen Schlüssel", () => {
    expect(supplierKey("Muster GmbH")).not.toBe(supplierKey("Muster Digital GmbH"));
    expect(supplierKey("GmbH")).toBe("");
    expect(supplierKey(null)).toBe("");
  });
});

describe("Vorschlag aus der Historie", () => {
  it("schon ein verbuchter Beleg zählt", () => {
    expect(suggestFromHistory([e("4210", "2026-10-01")])).toMatchObject({ code: "4210", count: 1, total: 1, taxRate: 19 });
    expect(suggestFromHistory([])).toBeNull();
  });

  it("Mehrheit der letzten 10, bei Gleichstand die jüngste", () => {
    expect(suggestFromHistory([e("4210", "2026-01-01"), e("4210", "2026-02-01"), e("4964", "2026-03-01")])).toMatchObject({ code: "4210", count: 2, total: 3 });
    expect(suggestFromHistory([e("4210", "2026-01-01"), e("4964", "2026-03-01")])).toMatchObject({ code: "4964", count: 1, total: 2 });
    const many = [...Array.from({ length: 10 }, (_, i) => e("4964", `2026-02-${String(i + 10).padStart(2, "0")}`)), ...Array.from({ length: 5 }, (_, i) => e("4210", `2025-01-0${i + 1}`))];
    expect(suggestFromHistory(many)).toMatchObject({ code: "4964", count: 10, total: 10 });
  });

  it("üblicher Steuersatz der gewählten Kategorie, letzter Anlass bei Geschäftsessen", () => {
    const s = suggestFromHistory([e("4650", "2026-03-01", 7, "Projektbesprechung"), e("4650", "2026-01-01", 7, "Kickoff"), e("4650", "2026-02-01", 19)]);
    expect(s).toMatchObject({ code: "4650", taxRate: 7, lastOccasion: "Projektbesprechung" });
  });

  it("Begründung im bekannten Stil", () => {
    expect(historyReason({ count: 4, total: 4 }, "Betahaus")).toBe("wie bei deinen letzten 4 Belegen von Betahaus");
    expect(historyReason({ count: 3, total: 4 }, "Betahaus")).toBe("wie bei 3 von 4 Belegen von Betahaus");
    expect(historyReason({ count: 1, total: 1 }, "Betahaus")).toBe("wie bei deinem letzten Beleg von Betahaus");
  });

  it("Historie schlägt Schlagwörter und ist übersteuerbar (der Vorschlag ändert nur den Startwert)", () => {
    const history = suggestFromHistory([e("4930", "2026-10-01")]);
    expect(suggestAccountWithReason("Hotel am Markt", "Am Markt GmbH", 100, history)).toMatchObject({ code: "4930", source: "history", count: 1 });
    expect(suggestAccountWithReason("Hotel am Markt", "Am Markt GmbH", 100, null)).toMatchObject({ code: "4670", source: "text" });
  });

  it("Index gruppiert nach Schlüssel, jüngste zuerst, höchstens 10", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ ...e("4210", `2026-01-${String(i + 1).padStart(2, "0")}`), supplierName: i % 2 ? "Betahaus GmbH" : "BETAHAUS" }));
    const index = buildSupplierIndex([...rows, { ...e("4964", "2026-05-01"), supplierName: "Adobe" }, { ...e("4900", "2026-05-01"), supplierName: "GmbH" }]);
    expect(Object.keys(index).sort()).toEqual(["adobe", "betahaus"]);
    expect(index.betahaus).toHaveLength(10);
    expect(index.betahaus[0].date).toBe("2026-01-12");
  });
});
