import { describe, expect, it } from "vitest";
import { settleAmounts, suggestReverseCharge } from "../amounts";
import { receiptDraftSchema } from "../schema";
import type { ReceiptDraft } from "../types";

const draft = (p: Partial<ReceiptDraft>): ReceiptDraft => ({
  supplierName: "Laden", receiptDate: "2026-12-23", receiptNumber: "", description: "", grossAmount: "", netAmount: "", taxAmount: "", taxRate: "19", taxLines: [],
  reverseCharge: "", skr03Account: "4930", entertainmentOccasion: "", entertainmentGuests: "", paid: false, paidAt: "", ...p,
});
const bookable = (d: ReceiptDraft) => receiptDraftSchema.safeParse(d).success;

describe("settleAmounts", () => {
  it("nur Brutto erkannt: Netto und Steuer aus dem Satz, mit Hinweis nur bei Umsatzsteuer", () => {
    const d = draft({ grossAmount: "14,24" });
    expect(bookable(d)).toBe(false);
    for (const ku of [true, false]) {
      const r = settleAmounts(d, ku);
      expect(r.draft).toMatchObject({ grossAmount: "14,24", netAmount: "11,97", taxAmount: "2,27" });
      expect(r.assumedRate).toBe(!ku);
      expect(bookable(r.draft)).toBe(true);
    }
  });

  it("Netto ohne Versandkosten: Kleinunternehmer rechnen aus dem Brutto, sonst bleibt die Abweichung sichtbar", () => {
    const d = draft({ grossAmount: "51,89", netAmount: "42,05", taxAmount: "3,39", taxRate: "7" });
    const ku = settleAmounts(d, true).draft;
    expect(ku).toMatchObject({ netAmount: "48,50", taxAmount: "3,39", taxRate: "7" });
    expect(bookable(ku)).toBe(true);
    expect(settleAmounts(d, false).draft).toBe(d);
  });

  it("mehrere Steuersätze, die nicht aufgehen: Kleinunternehmer bekommen einen Satz", () => {
    const d = draft({ grossAmount: "100,00", netAmount: "60,00", taxAmount: "6,60", taxRate: "mixed", taxLines: [{ rate: 19, net: "20,00", tax: "3,80" }, { rate: 7, net: "40,00", tax: "2,80" }] });
    const r = settleAmounts(d, true).draft;
    expect(r).toMatchObject({ taxRate: "7", taxLines: [], netAmount: "93,46", taxAmount: "6,54" });
    expect(bookable(r)).toBe(true);
  });

  it("Stimmiges und Belege ohne Betrag bleiben unverändert", () => {
    for (const d of [draft({}), draft({ grossAmount: "21,42", netAmount: "18,00", taxAmount: "3,42" })]) expect(settleAmounts(d, true).draft).toBe(d);
  });
});

describe("suggestReverseCharge", () => {
  const text = "Adobe Systems Software Ireland\nVAT ID IE6364992H\nReverse Charge";
  it("stellt auf 0 % und wählt die EU vor, wenn eine USt-IdNr. aus der EU auf dem Beleg steht", () => {
    expect(suggestReverseCharge(draft({ grossAmount: "60,00", netAmount: "", taxAmount: "" }), text)).toMatchObject({ taxRate: "0", netAmount: "60,00", taxAmount: "0,00", reverseCharge: "EU" });
  });
  it("lässt den Sitz offen, wenn nur die eigene deutsche Nummer zu sehen ist", () => {
    expect(suggestReverseCharge(draft({ grossAmount: "60,00", netAmount: "", taxAmount: "" }), "Reverse Charge\nDE123456789")).toMatchObject({ taxRate: "0", reverseCharge: "" });
  });
  it("ändert nichts bei ausgewiesener Steuer oder ohne Vermerk", () => {
    const taxed = draft({ grossAmount: "119,00", netAmount: "100,00", taxAmount: "19,00" });
    expect(suggestReverseCharge(taxed, text)).toBe(taxed);
    const plain = draft({ grossAmount: "60,00" });
    expect(suggestReverseCharge(plain, "IE6364992H")).toBe(plain);
  });
});
