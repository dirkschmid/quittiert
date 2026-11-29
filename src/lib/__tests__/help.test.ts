import { describe, expect, it } from "vitest";
import { HELP, type HelpEntry } from "../help";

/** Die Hilfetexte bleiben einheitlich: ein Satz im Tooltip, drei gefüllte Abschnitte, keine Gedankenstriche. */
describe("Hilfetexte", () => {
  const entries = Object.entries(HELP) as [string, HelpEntry][];

  it("jeder Eintrag hat Titel, Kurzsatz und alle drei Abschnitte", () => {
    for (const [id, e] of entries) {
      for (const k of ["title", "short", "what", "when", "app"] as const) expect(e[k]?.trim().length, `${id}.${k}`).toBeGreaterThan(5);
    }
  });

  it("der Tooltip ist ein einziger kurzer Satz", () => {
    for (const [id, e] of entries) {
      expect(e.short.length, id).toBeLessThanOrEqual(120);
      expect(e.short.trim().endsWith("."), id).toBe(true);
      expect(e.short.slice(0, -1).match(/[.!?] [A-ZÄÖÜ]/), id).toBeNull();
    }
  });

  it("keine Gedankenstriche, keine Paragrafen im Kurzsatz", () => {
    for (const [id, e] of entries) {
      for (const k of ["title", "short", "what", "when", "app"] as const) expect(e[k], `${id}.${k}`).not.toMatch(/ – | — /);
      expect(e.short, id).not.toMatch(/§/);
    }
  });

  it("interne Links zeigen auf Seiten der App", () => {
    for (const [id, e] of entries) if (e.link) expect(e.link.href, id).toMatch(/^\//);
  });
});
