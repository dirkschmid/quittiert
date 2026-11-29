import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { matchesWords, normalizeQuery, parseAmountQuery } from "../search";

describe("Globale Suche: Betragserkennung", () => {
  const exact = (q: string, v: number) => {
    const r = parseAmountQuery(q);
    assert.ok(r, `${q} sollte ein Betrag sein`);
    assert.ok(r.min <= v && v <= r.max && r.max - r.min < 0.02, `${q} → ${JSON.stringify(r)}`);
  };
  it("deutsche und englische Schreibweisen mit Nachkommastellen", () => {
    exact("1.144,49", 1144.49);
    exact("1144,49", 1144.49);
    exact("1144.49", 1144.49);
    exact("97,97 €", 97.97);
    exact("-12,90", 12.9);
    exact("12,9", 12.9);
  });
  it("ganze Euro suchen den Centbereich ab", () => {
    const r = parseAmountQuery("5057")!;
    assert.equal(r.min, 5057);
    assert.ok(r.max > 5057.5 && r.max < 5058);
    const t = parseAmountQuery("5.057")!;
    assert.equal(t.min, 5057);
  });
  it("Text, Nummern und Unsinn sind keine Beträge", () => {
    for (const q of ["RE-2026-0024", "Lumen", "1,2,3", "1.2.3", "0", "12,345", "1.14,49", "", "€"]) assert.equal(parseAmountQuery(q), null, q);
  });
});

describe("Globale Suche: Hilfsfunktionen", () => {
  it("normalisiert Leerzeichen und kürzt", () => {
    assert.equal(normalizeQuery("  RE   2026 "), "RE 2026");
    assert.equal(normalizeQuery(null), "");
    assert.equal(normalizeQuery("x".repeat(200)).length, 80);
  });
  it("lokaler Filter: alle Wörter, umlaut-tolerant", () => {
    assert.ok(matchesWords("Neue Rechnung erstellen", "rech neu"));
    assert.ok(matchesWords("Einstellungen Firma Steuer", "einstell"));
    assert.ok(matchesWords("Bankabgleich Umsätze", "umsaetze"));
    assert.ok(!matchesWords("Belege", "rechnung"));
  });
});
