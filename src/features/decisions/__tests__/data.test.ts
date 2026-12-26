import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allDecisions, decisionSections } from "../data";
import { allNav } from "@/config/navigation";

const changelog = readFileSync(join(process.cwd(), "CHANGELOG.md"), "utf8");

describe("Regeln und Entscheidungen", () => {
  it("jede Regel hat eine eindeutige Kennung", () => {
    const ids = [...allDecisions.map((d) => d.id), ...decisionSections.map((s) => s.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("jede Regel nennt Titel, Inhalt und Begründung", () => {
    for (const d of allDecisions) {
      expect(d.title.trim(), d.id).not.toBe("");
      expect(d.rule.trim(), d.id).not.toBe("");
      expect(d.why.trim(), d.id).not.toBe("");
    }
  });

  it("jede Version, auf die eine Regel verweist, steht im Changelog", () => {
    for (const d of allDecisions) {
      if (!d.since) continue;
      expect(d.since, d.id).toMatch(/^\d+\.\d+\.\d+$/);
      expect(changelog, `${d.id}: Version ${d.since}`).toMatch(new RegExp(`^## ${d.since.replace(/\./g, "\\.")}\\b`, "m"));
    }
  });

  it("offene Punkte haben keine Version, geltende schon, wenn sie aus dem Changelog stammen", () => {
    for (const d of allDecisions.filter((x) => x.status === "offen")) expect(d.since, d.id).toBeUndefined();
  });

  it("Links zeigen auf bestehende Seiten", () => {
    const known = new Set([...allNav.map((i) => i.href), "/rechnungen/neu", "/einstellungen/system", "/einstellungen/steuern", "/einstellungen/dokumente", "/einstellungen/arbeitsweise", "/altbeleg"]);
    for (const d of allDecisions) if (d.where) expect(known.has(d.where.href), `${d.id}: ${d.where.href}`).toBe(true);
  });

  it("Texte folgen den Ton-Regeln: kein Gedankenstrich, kein „wir“", () => {
    for (const d of allDecisions) {
      const text = `${d.title} ${d.rule} ${d.why}`;
      expect(text, d.id).not.toMatch(/[—–]/);
      // Die beiden Ton-Regeln nennen „wir“ als Beispiel dessen, was verboten ist.
      if (!d.id.startsWith("ton-")) expect(text, d.id).not.toMatch(/\b(wir|uns|unser\w*)\b/i);
    }
  });

  it("nichts, was nur Entwicklung oder Betrieb betrifft", () => {
    for (const s of decisionSections)
      for (const text of [s.intro, ...s.items.map((d) => `${d.title} ${d.rule} ${d.why}`)]) expect(text).not.toMatch(/\b(Deploy|Migration|Repository|Pull Request|CI|Fly|GitHub|YAML|SHA-256|Trigger|Unit-Test|\w+\.md)\b/);
  });

  it("Regeln stehen nicht mehr im Hauptmenü, sondern unter Hilfe", () => {
    expect(allNav.some((i) => i.href === "/regeln")).toBe(false);
    expect(allNav.some((i) => i.href === "/hilfe")).toBe(true);
  });
});
