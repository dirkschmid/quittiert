import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { calculate, parseDecimal } from "../calc";

describe("parseDecimal", () => {
  it("versteht deutsche und englische Schreibweise", () => {
    assert.equal(parseDecimal("1.234,56"), 1234.56);
    assert.equal(parseDecimal("12,5"), 12.5);
    assert.equal(parseDecimal("12.5"), 12.5);
    assert.equal(parseDecimal("1 200 €"), 1200);
    assert.equal(parseDecimal(""), 0);
    assert.equal(parseDecimal("abc"), 0);
  });
});

describe("calculate", () => {
  it("rundet kaufmännisch je Position und Steuersatz", () => {
    const r = calculate([
      { quantity: 3, unitPrice: 0.335, taxRate: 19 }, // 1.005 → 1.01
      { quantity: 1, unitPrice: 10, taxRate: 7 },
    ]);
    assert.equal(r.lines[0].net, 1.01);
    assert.equal(r.net, 11.01);
    assert.deepEqual(r.taxes.map((t) => [t.rate, t.base, t.tax]), [[19, 1.01, 0.19], [7, 10, 0.7]]);
    assert.equal(r.gross, 11.9);
  });

  it("berechnet Rabatt und Zwischensumme konsistent", () => {
    const r = calculate([{ quantity: 1, unitPrice: 3200, discountPercent: 10, taxRate: 19 }, { quantity: 8, unitPrice: 120, taxRate: 19 }]);
    assert.equal(r.subtotal, 4160);
    assert.equal(r.discountTotal, 320);
    assert.equal(r.net, 3840);
    assert.equal(r.subtotal - r.discountTotal, r.net);
    assert.equal(r.tax, 729.6);
    assert.equal(r.gross, 4569.6);
  });

  it("vermeidet Gleitkommafehler (0,1 + 0,2)", () => {
    const r = calculate([{ quantity: 1, unitPrice: 0.1, taxRate: 0 }, { quantity: 1, unitPrice: 0.2, taxRate: 0 }]);
    assert.equal(r.net, 0.3);
  });

  it("Kleinunternehmer: 0 % und Kategorie E", () => {
    const r = calculate([{ quantity: 2, unitPrice: 50, taxRate: 19 }], { smallBusiness: true });
    assert.equal(r.tax, 0);
    assert.equal(r.gross, 100);
    assert.equal(r.taxes[0].category, "E");
  });
});
