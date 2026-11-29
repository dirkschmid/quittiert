import { describe, expect, it } from "vitest";
import { companySettingsSchema } from "../schema";

const field = companySettingsSchema.shape.taxReservePercent;

describe("Einstellung Steuer-Rücklage", () => {
  it("leer oder fehlend ergibt den Standard 35", () => {
    expect(field.parse("")).toBe(35);
    expect(field.parse(undefined)).toBe(35);
  });

  it("liest deutsche Schreibweise, 0 schaltet ab", () => {
    expect(field.parse("40,5")).toBe(40.5);
    expect(field.parse("0")).toBe(0);
    expect(field.parse("35")).toBe(35);
  });

  it("lehnt negative, zu hohe und keine Zahlen ab", () => {
    expect(field.safeParse("-1").success).toBe(false);
    expect(field.safeParse("71").success).toBe(false);
    expect(field.safeParse("abc").success).toBe(false);
  });
});
