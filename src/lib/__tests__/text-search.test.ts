import { describe, expect, it } from "vitest";
import { matches } from "../text-search";

describe("matches", () => {
  it("findet alle Wörter in beliebiger Reihenfolge, ohne Rücksicht auf Umlaute und Großschreibung", () => {
    expect(matches("rucklage STEUER", ["Steuer-Rücklage", null])).toBe(true);
    expect(matches("strasse", ["Straße"])).toBe(true);
    expect(matches("Rücklage Storno", ["Steuer-Rücklage"])).toBe(false);
  });
  it("leere Suche trifft alles", () => expect(matches("  ", ["x"])).toBe(true));
});
