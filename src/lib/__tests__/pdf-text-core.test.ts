import { describe, expect, it } from "vitest";
import { isReadablePdfText } from "../pdf-text-core";

describe("Lesbarkeit der PDF-Textebene", () => {
  it("erkennt zerlegten Text (falsche Zeichenzuordnung der Schrift)", () => {
    const salat = [
      "4NUO @HM NI",
      "7JSU Pa JRVWJNR VWU (-",
      "JHMRXR VRX JU/ ,,,, )",
      "JHMRXR VIFWX / (",
      "2XHMXR VRX JU/ ( )() ( .). ( -,",
      "4NJ SP JRIJR 7JGbMUJR JUIJR SR IJU NS @JU NHJV 7 G8 N F JR XRI FX JHMRXR IJU NS",
      "ANHOJWW T/ @JU NHJ JGbMU",
      "7JVF W/ NROP C1A ) )c",
    ].join("\n");
    expect(isReadablePdfText(salat)).toBe(false);
  });

  it("nimmt deutschen Belegtext", () => {
    const text = "Rechnung\nRechnungsdatum: 23.12.2026\nTickettyp: Servicegebühr\nGesamt: (inkl. VAT) 14,24 €\nMit Apple Pay bezahlt";
    expect(isReadablePdfText(text)).toBe(true);
  });

  it("nimmt englischen Belegtext", () => {
    expect(isReadablePdfText("Invoice number 123\nDate 01.02.2026\nTotal amount 12.00 EUR\nVAT 19%")).toBe(true);
  });

  it("verwirft leeren Text", () => {
    expect(isReadablePdfText("")).toBe(false);
  });
});
