import { describe, expect, it } from "vitest";
import { looksLikeTaxOffice } from "../tax-office";

describe("Überweisung ans Finanzamt erkennen", () => {
  it("Umsatzsteuer wird vorgeschlagen", () => {
    expect(looksLikeTaxOffice({ counterpartyName: "Finanzamt Beispielstadt", purpose: "StNr 12/345/67890 USt 10.26" })).toBe(true);
    expect(looksLikeTaxOffice({ counterpartyName: "Landeshauptkasse", purpose: "Umsatzsteuer Oktober 2026" })).toBe(true);
    expect(looksLikeTaxOffice({ counterpartyName: null, purpose: "UST-VA 2026-10" })).toBe(true);
  });

  it("private Steuern nicht, auch wenn sie ans Finanzamt gehen", () => {
    expect(looksLikeTaxOffice({ counterpartyName: "Finanzamt Beispielstadt", purpose: "Einkommensteuer Vorauszahlung IV/2026" })).toBe(false);
    expect(looksLikeTaxOffice({ counterpartyName: "Finanzamt Beispielstadt", purpose: "ESt 2025 Nachzahlung" })).toBe(false);
    expect(looksLikeTaxOffice({ counterpartyName: "Finanzamt Beispielstadt", purpose: "Kirchensteuer und Solidaritätszuschlag" })).toBe(false);
    expect(looksLikeTaxOffice({ counterpartyName: "Bundeskasse", purpose: "Kfz-Steuer B-AB 123" })).toBe(false);
  });

  it("anderes bleibt unberührt", () => {
    expect(looksLikeTaxOffice({ counterpartyName: "Bürobedarf GmbH", purpose: "Rechnung 4711" })).toBe(false);
  });
});
