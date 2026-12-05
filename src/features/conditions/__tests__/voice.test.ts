import { describe, expect, it } from "vitest";
import { blockVoiceUpdates, DEFAULT_CONDITION_BLOCKS, usesFirstPerson, WE_FORM } from "../blocks";

const rows = () => DEFAULT_CONDITION_BLOCKS.map((b) => ({ id: b.key, key: b.key, text: b.text, textEn: b.textEn }));

describe("Textbausteine in Ich- oder Wir-Form", () => {
  it("Rechtsform entscheidet: ohne, Einzelunternehmen, Freiberufler, e. K. → ich; GmbH, UG, GbR → wir", () => {
    // e. K. ist ein einzelner eingetragener Kaufmann, also eine Person
    for (const f of [null, "", "Einzelunternehmen", "Freiberufler", "Selbstständig", "e. K.", "e.Kfm."]) expect(usesFirstPerson(f), String(f)).toBe(true);
    for (const f of ["GmbH", "UG (haftungsbeschränkt)", "GbR"]) expect(usesFirstPerson(f), f).toBe(false);
  });

  it("jeder Baustein mit „ich“ hat eine Wir-Fassung, und die Wir-Fassungen enthalten kein „ich“ mehr", () => {
    for (const b of DEFAULT_CONDITION_BLOCKS) {
      if (/\b(ich|Ich)\b/.test(b.text)) expect(WE_FORM[b.key], b.key).toBeDefined();
    }
    for (const [key, we] of Object.entries(WE_FORM)) {
      expect(DEFAULT_CONDITION_BLOCKS.some((b) => b.key === key), key).toBe(true);
      expect(we.text, key).not.toMatch(/\b(ich|Ich|mich|mir)\b/);
      expect(we.textEn, key).not.toMatch(/\b(I|my|me)\b/);
    }
  });

  it("Firma: unveränderter Grundbestand wechselt in die Wir-Form, zurück zur Ich-Form genauso", () => {
    const up = blockVoiceUpdates(rows(), false);
    expect(up.map((u) => u.id).sort()).toEqual(Object.keys(WE_FORM).sort());
    expect(up.find((u) => u.id === "haftung")!.text).toMatch(/^Wir haften/);
    const asWe = rows().map((r) => ({ ...r, ...up.find((u) => u.id === r.id) }));
    expect(blockVoiceUpdates(asWe, false)).toEqual([]);
    const back = blockVoiceUpdates(asWe, true);
    expect(back.find((u) => u.id === "haftung")!.text).toBe(DEFAULT_CONDITION_BLOCKS.find((b) => b.key === "haftung")!.text);
  });

  it("angepasste Bausteine bleiben unverändert", () => {
    const own = rows().map((r) => (r.key === "haftung" ? { ...r, text: "Meine eigene Haftungsregel." } : r));
    // Deutsch angepasst → bleibt; die unveränderte englische Fassung wechselt trotzdem
    const h = blockVoiceUpdates(own, false).find((u) => u.id === "haftung")!;
    expect(h.text).toBe("Meine eigene Haftungsregel.");
    expect(h.textEn).toMatch(/^We are liable/);
    expect(blockVoiceUpdates(rows(), true)).toEqual([]);
  });
});
