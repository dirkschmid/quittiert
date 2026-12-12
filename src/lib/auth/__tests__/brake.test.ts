import { describe, expect, it } from "vitest";
import { ALL_ADDRESSES, createBrake, PER_ADDRESS } from "../brake";

describe("Bremse", () => {
  it("je Adresse: nach der Grenze gesperrt, nach dem Zeitfenster wieder frei", () => {
    const b = createBrake();
    for (let i = 0; i < PER_ADDRESS.max; i++) b.fail("a", 1000 + i);
    expect(b.blocked("a", 2000)).toBe(true);
    expect(b.blocked("b", 2000)).toBe(false);
    expect(b.blocked("a", 1000 + PER_ADDRESS.windowMs + 1)).toBe(false);
  });

  it("insgesamt: viele Adressen zusammen sperren alle, bis das Zeitfenster vorbei ist", () => {
    const b = createBrake();
    for (let i = 0; i < ALL_ADDRESSES.max; i++) b.fail(`10.0.0.${i}`, 1000 + i);
    expect(b.blocked("neu", 5000)).toBe(true);
    expect(b.blocked("neu", 1000 + ALL_ADDRESSES.windowMs + ALL_ADDRESSES.max)).toBe(false);
  });

  it("Erfolg vergisst die Fehlversuche dieser Adresse", () => {
    const b = createBrake();
    for (let i = 0; i < PER_ADDRESS.max; i++) b.fail("a", 1000);
    b.reset("a");
    expect(b.blocked("a", 1001)).toBe(false);
  });
});
