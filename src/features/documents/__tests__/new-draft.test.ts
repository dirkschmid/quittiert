import { describe, expect, it } from "vitest";
import type { EditorContext } from "../queries";
import { newDraft } from "../new-draft";

const ctx = (company: Record<string, unknown>, blocks: { key: string; title: string; text: string; defaultOn: boolean }[] = []) =>
  ({ company: { paymentTermDays: 14, quoteValidityDays: 30, isSmallBusiness: true, ...company }, templates: [], conditionBlocks: blocks }) as unknown as EditorContext;

const zahlung = { key: "zahlung", title: "Zahlung", text: "Zahlbar in {zahlungsziel} Tagen.", defaultOn: true };

describe("Neues Angebot: einfach oder gegliedert", () => {
  it("Standard: einfache Positionsliste, nur die Standard-Bausteine", () => {
    const d = newDraft("QUOTE", ctx({}, [zahlung]));
    expect(d.structure?.parts).toEqual([]);
    expect(d.structure?.conditions).toEqual(["**Zahlung:** Zahlbar in {zahlungsziel} Tagen."]);
    expect(d.items[0].section).toBe("");
  });

  it("ohne Bausteine und ohne Voreinstellung gibt es keine Gliederung", () => {
    expect(newDraft("QUOTE", ctx({})).structure).toBeNull();
  });

  it("Voreinstellung gegliedert: Teil A mit Abschnitt A1, die erste Position liegt darin", () => {
    const d = newDraft("QUOTE", ctx({ quoteStartStructured: true }, [zahlung]));
    expect(d.structure?.parts.map((p) => [p.key, p.sections.map((s) => s.key)])).toEqual([["A", ["A1"]]]);
    expect(d.items[0].section).toBe("A1");
    expect(d.structure?.conditions).toHaveLength(1);
  });

  it("Rechnungen bleiben einfach, auch mit der Voreinstellung", () => {
    const d = newDraft("INVOICE", ctx({ quoteStartStructured: true }, [zahlung]));
    expect(d.structure).toBeNull();
    expect(d.items[0].section).toBe("");
  });
});
