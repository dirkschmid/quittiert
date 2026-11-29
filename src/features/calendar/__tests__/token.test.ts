import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/** Eigener Temp-Ordner: parallele Tests sehen den Schlüssel nicht */
const dir = mkdtempSync(path.join(tmpdir(), "quittiert-cal-"));
let token: typeof import("../token");
beforeAll(async () => {
  process.env.STORAGE_DIR = dir;
  token = await import("../token");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("Schlüssel des Kalender-Abos", () => {
  it("ohne Schlüssel ist der Kalender zu; einmal erzeugt bleibt er gleich; nur für den App-Nutzer lesbar", () => {
    expect(token.readCalendarToken()).toBeNull();
    expect(token.isCalendarToken("x".repeat(48))).toBe(false);
    const t = token.calendarToken();
    expect(t).toMatch(/^[a-f0-9]{48}$/);
    expect(token.calendarToken()).toBe(t);
    expect(token.isCalendarToken(t)).toBe(true);
    expect(token.isCalendarToken(t.slice(0, -1) + (t.endsWith("a") ? "b" : "a"))).toBe(false);
    expect(statSync(path.join(dir, "config", "kalender.json")).mode & 0o777).toBe(0o600);
  });

  it("neuer Link macht den alten ungültig", () => {
    const old = token.calendarToken();
    const fresh = token.rotateCalendarToken();
    expect(fresh).not.toBe(old);
    expect(token.isCalendarToken(old)).toBe(false);
    expect(token.isCalendarToken(fresh)).toBe(true);
  });
});
