import { describe, expect, it } from "vitest";
import { claimAutoReload, errorDigest } from "../client/auto-reload";

const memory = () => {
  const m = new Map<string, string>();
  return () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
};

describe("claimAutoReload", () => {
  it("lädt je Seite einmal von selbst neu, nach einer Minute wieder", () => {
    const s = memory();
    expect(claimAutoReload("/belege/a", 0, s)).toBe(true);
    expect(claimAutoReload("/belege/a", 5_000, s)).toBe(false);
    expect(claimAutoReload("/belege/b", 6_000, s)).toBe(true);
    expect(claimAutoReload("/belege/b", 70_000, s)).toBe(true);
  });

  it("nie ohne Speicher, sonst drohte eine Endlosschleife", () => {
    expect(claimAutoReload("/", 0, () => { throw new Error("gesperrt"); })).toBe(false);
  });
});

it("errorDigest: nur bei Serverfehlern", () => {
  expect(errorDigest(Object.assign(new Error("x"), { digest: "123" }))).toBe("123");
  for (const e of [new Error("x"), "text", null]) expect(errorDigest(e)).toBeNull();
});
