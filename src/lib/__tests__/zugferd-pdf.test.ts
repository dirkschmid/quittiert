import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { renderToBuffer } from "@react-pdf/renderer";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, decodePDFRawStream } from "pdf-lib";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { create } from "xmlbuilder2";
import type { CompanySettingsData } from "@/features/settings/queries";
import { PdfDocument } from "@/features/templates/pdf-document";
import { buildRenderModel, type RenderInput } from "@/features/templates/render-model";
import { TEMPLATE_DEFAULTS, TEMPLATE_PRESETS, type TemplateConfig } from "@/features/templates/types";
import { extractEInvoice } from "@/lib/server/einvoice-extract";
import { parseEInvoice } from "../einvoice";
import { generateXRechnung, type XRechnungInput } from "../xrechnung";
import { generateFacturX } from "../zugferd";
import { embedFacturX } from "../zugferd-pdf";

/** ZUGFeRD-PDF aus der echten Vorlage: PDF/A-3b von react-pdf, Rechnung eingebettet, mit quittiert wieder eingelesen. */

const company = {
  companyName: "Muster Digital GmbH", ownerName: "Max Mustermann", legalForm: "GmbH", street: "Friedrichstraße 123", zip: "10117", city: "Berlin",
  phone: "+49 30 1234567", email: "rechnung@muster-digital.example", website: "muster-digital.example", taxOffice: "Berlin", taxNumber: "30/123/45678", vatId: "DE123456789",
  registerCourt: "Amtsgericht Charlottenburg", registerNumber: "HRB 123456 B", bankName: "Berliner Sparkasse", bic: "COBADEFFXXX", iban: "DE89370400440532013000", accountHolder: "Muster Digital GmbH",
  isSmallBusiness: false,
} as unknown as CompanySettingsData;

const doc: RenderInput = {
  kind: "INVOICE", number: "MD-R-2026-0042", isDraft: false, issueDate: "2026-12-04", serviceDateStart: "2026-11-02", serviceDateEnd: "2026-11-30",
  dueDate: "2026-12-18", validUntil: "",
  buyer: { name: "Beispiel AG", contact: "Erika Muster", street: "Hauptstraße 5", zip: "80331", city: "München", countryCode: "DE", vatId: "DE987654321", email: "buchhaltung@beispiel.example", customerNumber: "K-1001" },
  items: [
    { articleNumber: "WS", title: "Workshop „Konzeption“ & Moderation", description: "Zwei Tage vor Ort, inkl. Vorbereitung", quantity: 16, unitCode: "HUR", unitPrice: 120, discountPercent: 0, taxRate: 19, taxCategory: "S" },
    { articleNumber: "", title: "Fachbuch", description: "", quantity: 2, unitCode: "C62", unitPrice: 39.9, discountPercent: 5, taxRate: 7, taxCategory: "S" },
  ],
  introText: "Vielen Dank für den Auftrag. Wir berechnen:", closingText: "Mit freundlichen Grüßen", leitwegId: "", purchaseOrderReference: "BE-2207", taxExemptionReason: "",
};

const invoice: XRechnungInput = {
  number: "MD-R-2026-0042", issueDate: doc.issueDate, dueDate: doc.dueDate || null, serviceDateStart: doc.serviceDateStart, serviceDateEnd: doc.serviceDateEnd, purchaseOrderReference: "BE-2207",
  seller: { name: "Muster Digital GmbH", street: "Friedrichstraße 123", zip: "10117", city: "Berlin", countryCode: "DE", vatId: "DE123456789", taxNumber: "30/123/45678", email: "rechnung@muster-digital.example", phone: "+49 30 1234567", iban: "DE89370400440532013000", bic: "COBADEFFXXX" },
  buyer: { name: "Beispiel AG", street: "Hauptstraße 5", zip: "80331", city: "München", countryCode: "DE", vatId: "DE987654321", email: "buchhaltung@beispiel.example", customerNumber: "K-1001" },
  items: doc.items.map((i) => ({ ...i, articleNumber: i.articleNumber || null })),
};

const tpl = (key: keyof typeof TEMPLATE_PRESETS): TemplateConfig => ({ ...TEMPLATE_DEFAULTS, ...TEMPLATE_PRESETS[key].style, primaryColor: "#4F46E5" });

async function render(key: keyof typeof TEMPLATE_PRESETS, pdfa: boolean) {
  const model = buildRenderModel(tpl(key), company, doc);
  const el = createElement(PdfDocument, { template: tpl(key), model, title: `Rechnung ${doc.number}`, pdfa }) as Parameters<typeof renderToBuffer>[0];
  return new Uint8Array(await renderToBuffer(el));
}

const xmpOf = (pdf: PDFDocument) => {
  const s = pdf.context.lookup(pdf.catalog.get(PDFName.of("Metadata"))) as PDFRawStream;
  return new TextDecoder().decode(s.dict.get(PDFName.of("Filter")) ? decodePDFRawStream(s).decode() : s.getContents());
};

/** Alle Schriften eingebettet (PDF/A 6.2.11.4): keine Standardschrift ohne Schriftdatei */
function fontProblems(pdf: PDFDocument): string[] {
  const problems: string[] = [];
  for (const [ref, obj] of pdf.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || obj.get(PDFName.of("Type")) !== PDFName.of("Font")) continue;
    const subtype = obj.get(PDFName.of("Subtype"));
    if (subtype === PDFName.of("Type0")) continue; // geprüft über die Nachfahren (CIDFontType2)
    const descriptor = obj.lookupMaybe(PDFName.of("FontDescriptor"), PDFDict);
    const embedded = descriptor && ["FontFile", "FontFile2", "FontFile3"].some((k) => descriptor.has(PDFName.of(k)));
    if (!embedded) problems.push(`${ref.toString()} ${obj.get(PDFName.of("BaseFont"))?.toString()} nicht eingebettet`);
  }
  return problems;
}

/** Anmerkungen (Links) müssen druckbar sein (PDF/A 6.3.2): Flag 4 gesetzt */
function annotationProblems(pdf: PDFDocument): string[] {
  const problems: string[] = [];
  for (const page of pdf.getPages()) {
    const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
    for (const a of annots?.asArray() ?? []) {
      const dict = (a instanceof PDFRef ? pdf.context.lookup(a) : a) as PDFDict;
      const f = dict.lookupMaybe(PDFName.of("F"), PDFNumber)?.asNumber() ?? 0;
      if (!(f & 4)) problems.push(`Anmerkung ohne Druck-Flag (F=${f})`);
    }
  }
  return problems;
}

describe("ZUGFeRD-PDF", () => {
  it.each(Object.keys(TEMPLATE_PRESETS) as (keyof typeof TEMPLATE_PRESETS)[])("Vorlage %s: PDF/A-3b mit eingebetteter Rechnung", async (key) => {
    const xml = generateFacturX(invoice);
    const out = await embedFacturX(await render(key, true), xml, { date: new Date("2026-12-04T10:00:00Z") });
    expect(new TextDecoder().decode(out.slice(0, 8))).toBe("%PDF-1.7");

    const pdf = await PDFDocument.load(out, { updateMetadata: false });
    const xmp = xmpOf(pdf);
    expect(xmp).toMatch(/<pdfaid:part>3<\/pdfaid:part>\s*<pdfaid:conformance>B<\/pdfaid:conformance>/);
    expect(xmp).toContain("<fx:DocumentFileName>factur-x.xml</fx:DocumentFileName>");
    expect(xmp).toContain("<fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>");
    expect(xmp).toContain("<pdfaSchema:prefix>fx</pdfaSchema:prefix>");
    // Metadaten unkomprimiert, Farbprofil als OutputIntent, Datei im Katalog unter /AF mit Beziehung „Alternative“
    expect((pdf.context.lookup(pdf.catalog.get(PDFName.of("Metadata"))) as PDFRawStream).dict.has(PDFName.of("Filter"))).toBe(false);
    expect(pdf.catalog.lookup(PDFName.of("OutputIntents"), PDFArray).size()).toBe(1);
    const af = pdf.catalog.lookup(PDFName.of("AF"), PDFArray);
    expect(af.size()).toBe(1);
    const spec = af.lookup(0, PDFDict);
    expect(spec.get(PDFName.of("AFRelationship"))).toBe(PDFName.of("Alternative"));
    const embedded = pdf.context.lookup(spec.lookup(PDFName.of("EF"), PDFDict).get(PDFName.of("F"))) as PDFRawStream;
    expect(embedded.dict.get(PDFName.of("Subtype"))?.toString()).toBe("/text#2Fxml");
    expect(fontProblems(pdf)).toEqual([]);
    expect(annotationProblems(pdf)).toEqual([]);

    // So liest jede Software die Rechnung: eingebettete Datei aus der PDF, dann CII
    const extracted = await extractEInvoice(out, "application/pdf");
    expect(extracted).toMatchObject({ embedded: true, fileName: "factur-x.xml" });
    expect(extracted!.xml).toBe(xml);
    const e = parseEInvoice(extracted!.xml);
    expect(e).toMatchObject({ syntax: "CII", number: "MD-R-2026-0042", totals: { payable: 2365.92 } });
  }, 30_000);

  it("XMP bleibt gültiges XML, auch mit „&“ im Firmennamen", async () => {
    const model = buildRenderModel(tpl("studio"), { ...company, companyName: "Schmidt & Söhne <Design>" } as CompanySettingsData, doc);
    const el = createElement(PdfDocument, { template: tpl("studio"), model, title: `Rechnung ${doc.number}`, pdfa: true }) as Parameters<typeof renderToBuffer>[0];
    const out = await embedFacturX(new Uint8Array(await renderToBuffer(el)), generateFacturX(invoice));
    const xmp = xmpOf(await PDFDocument.load(out, { updateMetadata: false }));
    const rdf = xmp.slice(xmp.indexOf("<x:xmpmeta"), xmp.indexOf("</x:xmpmeta>") + "</x:xmpmeta>".length);
    expect(() => create(rdf)).not.toThrow();
  }, 30_000);

  it("ohne PDF/A gibt es keine ZUGFeRD-Datei", async () => {
    await expect(embedFacturX(await render("studio", false), generateFacturX(invoice))).rejects.toThrow(/PDF\/A/);
  }, 30_000);

  /**
   * Varianten für einen externen Validator (veraPDF / Mustang): ZF_DUMP=<Ordner> schreibt die PDFs dorthin.
   * Alle Vorlagen, mit Logo (PNG mit Transparenz), Kleinunternehmer, Storno, Reverse Charge, ohne Leistungsdatum.
   */
  it.skipIf(!process.env.ZF_DUMP)("schreibt Varianten für den Validator", async () => {
    const dir = process.env.ZF_DUMP!;
    mkdirSync(dir, { recursive: true });
    const logo = `data:image/png;base64,${readFileSync("public/icon-192.png").toString("base64")}`;
    const ku = { ...company, isSmallBusiness: true, vatId: null } as unknown as CompanySettingsData;
    const variants: { name: string; key: keyof typeof TEMPLATE_PRESETS; logo?: boolean; co?: CompanySettingsData; d?: Partial<RenderInput>; inv?: Partial<XRechnungInput> }[] = [
      ...(Object.keys(TEMPLATE_PRESETS) as (keyof typeof TEMPLATE_PRESETS)[]).map((key) => ({ name: `vorlage-${key}`, key })),
      ...(Object.keys(TEMPLATE_PRESETS) as (keyof typeof TEMPLATE_PRESETS)[]).map((key) => ({ name: `logo-${key}`, key, logo: true })),
      {
        name: "kleinunternehmer", key: "studio", co: { ...ku, registerNumber: null, registerCourt: null, legalForm: null } as unknown as CompanySettingsData,
        d: { items: doc.items.map((i) => ({ ...i, taxRate: 0, taxCategory: "E" as const })) },
        inv: { seller: { ...invoice.seller, isSmallBusiness: true, vatId: null, registerNumber: null }, items: invoice.items.map((i) => ({ ...i, taxRate: 0, taxCategory: "E" as const })) },
      },
      {
        name: "storno", key: "editorial",
        d: { kind: "CANCELLATION", items: doc.items.map((i) => ({ ...i, quantity: -i.quantity })) },
        inv: { typeCode: "384", precedingInvoice: { number: "MD-R-2026-0041", issueDate: "2026-11-20" }, dueDate: null, items: invoice.items.map((i) => ({ ...i, quantity: -i.quantity })) },
      },
      {
        name: "reverse-charge", key: "horizon",
        d: { buyer: { ...doc.buyer, countryCode: "AT", vatId: "ATU12345678", city: "Wien", zip: "1010" }, items: [{ ...doc.items[0], taxRate: 0, taxCategory: "AE" }] },
        inv: { buyer: { ...invoice.buyer, countryCode: "AT", vatId: "ATU12345678", city: "Wien", zip: "1010" }, items: [{ ...invoice.items[0], taxRate: 0, taxCategory: "AE" }] },
      },
      { name: "ohne-leistungsdatum", key: "studio", d: { serviceDateStart: "", serviceDateEnd: "" }, inv: { serviceDateStart: null, serviceDateEnd: null } },
      { name: "sonderzeichen", key: "accentBanner", co: { ...company, companyName: "Schmidt & Söhne „Design“ <GmbH>" } as CompanySettingsData, inv: { seller: { ...invoice.seller, name: "Schmidt & Söhne „Design“ <GmbH>" } } },
    ];
    for (const v of variants) {
      const t = { ...tpl(v.key), ...(v.logo ? { logoUrl: logo } : {}) };
      const model = buildRenderModel(t, v.co ?? company, { ...doc, ...v.d });
      const el = createElement(PdfDocument, { template: t, model, title: `Rechnung ${doc.number}`, pdfa: true }) as Parameters<typeof renderToBuffer>[0];
      const out = await embedFacturX(new Uint8Array(await renderToBuffer(el)), generateFacturX({ ...invoice, ...v.inv }));
      writeFileSync(`${dir}/${v.name}.pdf`, out);
      writeFileSync(`${dir}/${v.name}.xrechnung.xml`, generateXRechnung({ ...invoice, ...v.inv }));
    }
  }, 120_000);
});
