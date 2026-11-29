import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import type { CompanySettingsData } from "@/features/settings/queries";
import { contrastRatio, readableOn } from "@/lib/color";
import { accentText, grossFill } from "../layouts";
import { PdfDocument } from "../pdf-document";
import { buildRenderModel } from "../render-model";
import { sampleDocument } from "../sample-document";
import { COLOR_PRESETS, TEMPLATE_DEFAULTS, TEMPLATE_PRESETS, type TemplateConfig } from "../types";

describe("Farben der Vorlagen", () => {
  it("lässt dunkle Farben unverändert und dunkelt helle bis 4,5 : 1 ab", () => {
    expect(readableOn("#0F172A")).toBe("#0F172A");
    const gold = readableOn("#B7791F");
    expect(gold).not.toBe("#B7791F");
    expect(contrastRatio(gold, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(readableOn("#FFFF00"), "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(readableOn("kaputt")).toBe("kaputt");
  });

  it("Gesamtbetrag ist auch auf der getönten Fläche des Kopfbands lesbar", () => {
    const t = { secondaryColor: "#E36414" };
    expect(contrastRatio(accentText(t, grossFill(t)), grossFill(t))).toBeGreaterThanOrEqual(4.5);
  });

  it("jedes Farbschema erreicht als Text 4,5 : 1 und ist eindeutig", () => {
    for (const p of COLOR_PRESETS) {
      expect(contrastRatio(p.primary, "#FFFFFF"), p.name).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.accent, "#FFFFFF"), p.name).toBeGreaterThanOrEqual(4.5);
    }
    expect(new Set(COLOR_PRESETS.map((p) => `${p.primary}${p.accent}`)).size).toBe(COLOR_PRESETS.length);
    expect(new Set(COLOR_PRESETS.map((p) => p.name)).size).toBe(COLOR_PRESETS.length);
  });

  it("die Startfarben der Design-Varianten stammen aus den Farbschemata", () => {
    for (const [key, p] of Object.entries(TEMPLATE_PRESETS)) {
      const known = COLOR_PRESETS.some((c) => c.primary === p.colors.primaryColor && c.accent === p.colors.secondaryColor) || p.colors.primaryColor === p.colors.secondaryColor;
      expect(known, key).toBe(true);
    }
  });
});

const company = {
  companyName: "Studio Beispiel", ownerName: "Alex Beispiel", legalForm: null, street: "Musterweg 1", zip: "10115", city: "Berlin",
  email: "hallo@example.com", website: "example.com", taxNumber: "12/345/67890", vatId: "DE123456789",
  iban: "DE02120300000000202051", bic: "BYLADEM1001", bankName: "Beispielbank", accountHolder: "Alex Beispiel", isSmallBusiness: false, paymentTermDays: 14,
} as unknown as CompanySettingsData;

const pageCount = (b: Buffer) => (b.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;

describe("kurze Rechnung passt auf eine Seite", () => {
  // Beispielrechnung: vier Positionen mit Beschreibungen, Rabatt, zwei Steuersätze, sechs Angaben
  for (const key of ["studio", "editorial", "colorHeader", "accentBanner"] as const) {
    it(TEMPLATE_PRESETS[key].label, async () => {
      const t: TemplateConfig = { ...TEMPLATE_DEFAULTS, ...TEMPLATE_PRESETS[key].style };
      const model = buildRenderModel(t, company, sampleDocument("INVOICE", company));
      const pdf = await renderToBuffer(createElement(PdfDocument, { template: t, model, title: "Test" }) as Parameters<typeof renderToBuffer>[0]);
      expect(pageCount(pdf)).toBe(1);
    });
  }

  // Die Leiste braucht für die Angaben-Leiste unter der Anschrift rund 10 mm mehr: drei Positionen
  it("Leiste: drei Positionen", async () => {
    const t: TemplateConfig = { ...TEMPLATE_DEFAULTS, ...TEMPLATE_PRESETS.horizon.style };
    const doc = sampleDocument("INVOICE", company);
    const model = buildRenderModel(t, company, { ...doc, items: doc.items.slice(0, 3) });
    const pdf = await renderToBuffer(createElement(PdfDocument, { template: t, model, title: "Test" }) as Parameters<typeof renderToBuffer>[0]);
    expect(pageCount(pdf)).toBe(1);
  });
});
