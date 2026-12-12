import { describe, expect, it } from "vitest";
import { createBrake } from "../brake";

describe("Bremse", () => {
  it("je Adresse: nach 5 Fehlversuchen in einer Minute gesperrt, danach wieder frei", () => {
    const b = createBrake();
    for (let i = 0; i < 5; i++) b.fail("a", 1000 + i);
    expect(b.blocked("a", 2000)).toBe(true);
    expect(b.blocked("b", 2000)).toBe(false);
    expect(b.blocked("a", 1000 + 60_001)).toBe(false);
  });

  it("insgesamt: 20 Fehlversuche von verschiedenen Adressen in 10 Minuten sperren alle", () => {
    const b = createBrake();
    for (let i = 0; i < 20; i++) b.fail(`10.0.0.${i}`, 1000 + i);
    expect(b.blocked("neu", 5000)).toBe(true);
    expect(b.blocked("neu", 1000 + 10 * 60_000 + 20)).toBe(false);
  });

  it("Erfolg vergisst die Fehlversuche dieser Adresse", () => {
    const b = createBrake();
    for (let i = 0; i < 5; i++) b.fail("a", 1000);
    b.reset("a");
    expect(b.blocked("a", 1001)).toBe(false);
  });
});
