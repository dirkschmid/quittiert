import { describe, expect, it } from "vitest";
import { blockLine, conditionLine, parseConditionLine } from "../blocks";

describe("Konditionen als Liste: Zeile ↔ Titel und Text", () => {
  it("zerlegt „**Titel:** Text“ und setzt es unverändert wieder zusammen", () => {
    const line = blockLine({ title: "Zahlung", text: "Zahlbar innerhalb von {zahlungsziel} Tagen." });
    expect(parseConditionLine(line)).toEqual({ title: "Zahlung", text: "Zahlbar innerhalb von {zahlungsziel} Tagen." });
    expect(conditionLine(parseConditionLine(line))).toBe(line);
  });

  it("Zeile ohne Titel bleibt reiner Text", () => {
    expect(parseConditionLine("Preise netto zzgl. USt.")).toEqual({ title: "", text: "Preise netto zzgl. USt." });
    expect(conditionLine({ title: "", text: "Preise netto zzgl. USt." })).toBe("Preise netto zzgl. USt.");
  });

  it("Titel mit Doppelpunkt am Ende und Zeilenumbrüche im Text werden geglättet", () => {
    expect(conditionLine({ title: "Abnahme:", text: "Erste Zeile\nzweite Zeile" })).toBe("**Abnahme:** Erste Zeile zweite Zeile");
  });

  it("Titel ohne Text bleibt erhalten, leerer Punkt wird leer", () => {
    expect(parseConditionLine("**Haftung:**")).toEqual({ title: "Haftung", text: "" });
    expect(conditionLine({ title: "", text: "  " })).toBe("");
  });
});
