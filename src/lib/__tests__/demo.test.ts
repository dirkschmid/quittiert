import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_BLOCKED_MESSAGE, demoBlocked, demoResetDue, isDemo } from "../demo";

afterEach(() => vi.unstubAllEnvs());

describe("Demo-Modus", () => {
  it("nur mit DEMO=1", () => {
    expect(isDemo({ DEMO: "1" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(isDemo({ DEMO: "true" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(isDemo({} as NodeJS.ProcessEnv)).toBe(false);
  });

  it("sperrt Aktionen nur in der Demo", () => {
    vi.stubEnv("DEMO", "");
    expect(demoBlocked()).toBeNull();
    vi.stubEnv("DEMO", "1");
    expect(demoBlocked()).toEqual({ ok: false, message: DEMO_BLOCKED_MESSAGE });
  });
});

describe("nächtliches Zurücksetzen (3 Uhr Berlin)", () => {
  // 1. Dezember: Berlin ist UTC+1
  const at = (utc: string) => new Date(utc);

  it("vor 3 Uhr nicht fällig, danach einmal am Tag", () => {
    expect(demoResetDue(null, at("2026-12-01T01:59:00Z"))).toBe(false); // 02:59 Berlin
    expect(demoResetDue(null, at("2026-12-01T02:00:00Z"))).toBe(true); // 03:00 Berlin
    expect(demoResetDue("2026-12-01", at("2026-12-01T20:00:00Z"))).toBe(false);
    expect(demoResetDue("2026-12-01", at("2026-12-02T02:10:00Z"))).toBe(true);
  });

  it("rechnet in Berliner Zeit, auch in der Sommerzeit", () => {
    expect(demoResetDue("2026-06-30", at("2026-07-01T00:30:00Z"))).toBe(false); // 02:30 Berlin
    expect(demoResetDue("2026-06-30", at("2026-07-01T01:00:00Z"))).toBe(true); // 03:00 Berlin
  });
});
