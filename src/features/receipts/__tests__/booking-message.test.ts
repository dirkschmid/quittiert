import { describe, expect, it } from "vitest";
import { bookingMessage, bookingProblems, receiptDraftSchema } from "../schema";

const draft = (patch: object) =>
  receiptDraftSchema.parse({
    supplierName: "Trattoria Muster", receiptDate: "2026-11-10", receiptNumber: "", description: "", grossAmount: "119,00", netAmount: "100,00", taxAmount: "19,00", taxRate: "19",
    taxLines: [], reverseCharge: "", skr03Account: "4930", entertainmentOccasion: "", entertainmentGuests: "", paid: false, paidAt: "", ...patch,
  });

describe("Meldung zu fehlenden Angaben", () => {
  it("nennt die offenen Felder einer Bewirtung", () => {
    expect(bookingMessage(bookingProblems(draft({ skr03Account: "4650" })))).toBe("Zum Verbuchen fehlt noch: Anlass und Gäste.");
  });
  it("zählt mehrere Felder in der Reihenfolge des Formulars auf", () => {
    expect(bookingMessage(bookingProblems(draft({ supplierName: "", grossAmount: "", skr03Account: "" })))).toBe("Zum Verbuchen fehlt noch: Lieferant, Betrag und Kategorie.");
  });
  it("hat nichts zu melden, wenn alles da ist", () => {
    expect(bookingProblems(draft({}))).toEqual({});
  });
});
