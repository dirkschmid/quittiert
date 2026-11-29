import { describe, expect, it } from "vitest";
import { templateText } from "../default-texts";
import { TEMPLATE_DEFAULTS } from "../types";

describe("Einleitung und Schlusstext der Vorlage", () => {
  it("Deutsch: der Text der Vorlage", () => {
    expect(templateText(TEMPLATE_DEFAULTS, "intro", false, "DE")).toBe(TEMPLATE_DEFAULTS.quoteIntroText);
    expect(templateText(TEMPLATE_DEFAULTS, "closing", true, "DE")).toBe(TEMPLATE_DEFAULTS.invoiceClosingText);
  });

  it("Englisch ohne eigene Fassung: eingebauter Text in Ich- oder Wir-Form nach Rechtsform", () => {
    expect(templateText(TEMPLATE_DEFAULTS, "intro", false, "EN", null)).toBe("I am pleased to submit the following quote:");
    expect(templateText(TEMPLATE_DEFAULTS, "intro", false, "EN", "Einzelunternehmen")).toMatch(/^I am/);
    expect(templateText(TEMPLATE_DEFAULTS, "intro", false, "EN", "GmbH")).toBe("We are pleased to submit the following quote:");
    expect(templateText(TEMPLATE_DEFAULTS, "intro", true, "EN", "GbR")).toMatch(/^Thank you for your order\. We are invoicing/);
  });

  it("Englisch mit eigener Fassung der Vorlage", () => {
    const t = { ...TEMPLATE_DEFAULTS, invoiceClosingTextEn: "Payable within 14 days." };
    expect(templateText(t, "closing", true, "EN", "GmbH")).toBe("Payable within 14 days.");
    expect(templateText({ ...t, invoiceClosingTextEn: "  " }, "closing", true, "EN")).toMatch(/^Please transfer/);
  });
});
