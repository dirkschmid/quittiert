import { describe, expect, it } from "vitest";
import { blockLine, blockLineFor, DEFAULT_CONDITION_BLOCKS, fillPlaceholders, hasBlock, hasEnglish, keyFromTitle, swapBlockLanguage } from "../blocks";
import { parseQuoteYaml } from "@/lib/quote-yaml";

describe("Textbausteine", () => {
  it("Grundbestand: per Sie, mit Haftung und Abnahme, Kürzel eindeutig", () => {
    const keys = DEFAULT_CONDITION_BLOCKS.map((b) => b.key);
    expect(keys).toEqual(expect.arrayContaining(["zahlung", "mitwirkung", "aenderungen", "abnahme", "haftung", "nutzungsrechte"]));
    expect(new Set(keys).size).toBe(keys.length);
    for (const b of DEFAULT_CONDITION_BLOCKS) expect(b.text, b.key).not.toMatch(/\b(du|dein|deine|dir|dich)\b/i);
    expect(DEFAULT_CONDITION_BLOCKS.find((b) => b.key === "mitwirkung")?.text).toMatch(/stellen Sie/);
  });

  it("Platzhalter: bekannte werden gefüllt, leere und unbekannte bleiben sichtbar stehen", () => {
    expect(fillPlaceholders("Zahlbar in {zahlungsziel} Tagen, {stundensatz}.", { zahlungsziel: "30", stundensatz: "95,00 €" })).toBe("Zahlbar in 30 Tagen, 95,00 €.");
    expect(fillPlaceholders("bis {gueltig_bis} {foo}", { gueltig_bis: "" })).toBe("bis {gueltig_bis} {foo}");
  });

  it("Zeile, Erkennung am Titel und Kürzel aus dem Titel", () => {
    const b = { title: "Abnahme", text: "Text." };
    expect(blockLine(b)).toBe("**Abnahme:** Text.");
    expect(hasBlock(["**Abnahme:** geänderter Text"], b)).toBe(true);
    expect(hasBlock(["Abnahme ohne Fett"], b)).toBe(false);
    expect(keyFromTitle("Änderungen & Fristen")).toBe("aenderungen_fristen");
  });

  it("YAML: Bausteine aus den Einstellungen, unbekannte mit Hinweis", () => {
    const yaml = `format: 2
kunde: { name: Test GmbH }
angebot: { datum: 2026-11-21, betreff: Test }
teile:
  - titel: A
    abschnitte:
      - { titel: Konzept, preis: pauschale, betrag: 100, leistungen: [Konzept] }
konditionen:
  bausteine: [eigen, abnahme, gibtsnicht]
`;
    const q = parseQuoteYaml(yaml, {
      rates: { stundensatz: 90, stundensatz_event: 90, stundensatz_beratung: 90, tagessatz: 720 },
      blocks: [{ key: "eigen", title: "Eigen", text: "Mein Text." }],
    });
    expect(q.structure.conditions).toEqual(["**Eigen:** Mein Text."]);
    expect(q.warnings.join(" ")).toMatch(/„abnahme“ unbekannt.*eigen/);
    expect(q.warnings.join(" ")).toMatch(/„gibtsnicht“ unbekannt/);
  });
});

describe("Textbausteine auf Englisch", () => {
  const zahlung = DEFAULT_CONDITION_BLOCKS.find((b) => b.key === "zahlung")!;

  it("jeder Baustein im Grundbestand hat eine englische Fassung mit denselben Platzhaltern", () => {
    for (const b of DEFAULT_CONDITION_BLOCKS) {
      expect(hasEnglish(b), b.key).toBe(true);
      expect(b.textEn.match(/\{[a-z_]+\}/g) ?? [], b.key).toEqual(b.text.match(/\{[a-z_]+\}/g) ?? []);
      expect(b.textEn, b.key).not.toMatch(/[äöüß]/);
    }
  });

  it("Einfügen in der Sprache des Dokuments, ohne englische Fassung die deutsche", () => {
    expect(blockLineFor(zahlung, "EN")).toBe("**Payment:** Payable within {zahlungsziel} days of the invoice date without deduction.");
    expect(blockLineFor(zahlung, "DE")).toMatch(/^\*\*Zahlung:\*\*/);
    expect(blockLineFor({ title: "Nur DE", text: "Text", titleEn: "", textEn: "" }, "EN")).toBe("**Nur DE:** Text");
    expect(hasBlock(["**Payment:** anders formuliert"], zahlung)).toBe(true);
  });

  it("Sprachwechsel tauscht unveränderte Bausteine, angepasste und eigene Zeilen bleiben", () => {
    const changed = "**Zahlung:** Zahlbar sofort.";
    const own = "**Hosting:** bleibt beim Kunden.";
    const en = swapBlockLanguage([blockLineFor(zahlung, "DE"), changed, own], DEFAULT_CONDITION_BLOCKS, "EN");
    expect(en).toEqual([blockLineFor(zahlung, "EN"), changed, own]);
    expect(swapBlockLanguage(en, DEFAULT_CONDITION_BLOCKS, "DE")[0]).toBe(blockLineFor(zahlung, "DE"));
  });
});
