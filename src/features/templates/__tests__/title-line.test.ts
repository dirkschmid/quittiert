import { renderToBuffer } from "@react-pdf/renderer";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createElement } from "react";
import { expect, it } from "vitest";
import type { CompanySettingsData } from "@/features/settings/queries";
import { PdfDocument } from "../pdf-document";
import { buildRenderModel, type RenderInput } from "../render-model";
import { TEMPLATE_DEFAULTS, type TemplateConfig } from "../types";

const company = { companyName: "Muster", street: "Weg 1", zip: "12345", city: "Berlin", isSmallBusiness: true } as unknown as CompanySettingsData;
const doc = {
  kind: "INVOICE", number: "MD-R-0042", isDraft: false, issueDate: "2026-12-04", serviceDateStart: "2026-12-01", serviceDateEnd: "", dueDate: "2026-12-18", validUntil: "",
  buyer: { name: "Beispiel AG", contact: "", street: "Weg 5", zip: "80331", city: "München", countryCode: "DE", vatId: "", email: "", customerNumber: "K-1" },
  items: [{ articleNumber: "", title: "Workshop", description: "", quantity: 1, unitCode: "C62", unitPrice: 100, discountPercent: 0, taxRate: 0, taxCategory: "E" }],
  introText: null, closingText: null, leitwegId: "", purchaseOrderReference: "", taxExemptionReason: "",
} as RenderInput;

/** Titel und Nummer stehen in jeder Schrift auf derselben Grundlinie, wie in der Vorschau */
it.each(
  (["CLASSIC", "HORIZON"] as const).flatMap((layout) => (["Inter", "Roboto", "Merriweather", "JetBrainsMono", "RobotoMono"] as const).map((font) => [layout, font] as const)),
)("%s mit %s", async (layout, fontFamily) => {
  const template = { ...TEMPLATE_DEFAULTS, layout, fontFamily } as TemplateConfig;
  const el = createElement(PdfDocument, { template, model: buildRenderModel(template, company, doc), title: "Test" }) as Parameters<typeof renderToBuffer>[0];
  const pdf = await getDocument({ data: new Uint8Array(await renderToBuffer(el)) }).promise;
  const runs = (await (await pdf.getPage(1)).getTextContent()).items.flatMap((i) => ("str" in i && i.str.trim() ? [{ text: i.str.trim(), size: i.transform[0], x: i.transform[4], y: i.transform[5], end: i.transform[4] + i.width }] : []));
  const title = runs.find((r) => r.text === "Rechnung" && Math.round(r.size) === 15)!;
  const number = runs.filter((r) => r.text === "MD-R-0042" && Math.round(r.size) === 10).sort((a, b) => Math.abs(a.y - title.y) - Math.abs(b.y - title.y))[0];
  expect(Math.abs(number.y - title.y)).toBeLessThan(0.1);
  expect(number.x - title.end).toBeGreaterThan(5);
  expect(number.x - title.end).toBeLessThan(12);
});
