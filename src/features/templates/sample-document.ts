import type { CompanySettingsData } from "@/features/settings/queries";
import type { RenderInput } from "./render-model";
import { DEFAULT_NUMBER_TEMPLATES, renderNumber, suggestCompanyCode } from "@/lib/number-format";
import { parseQuoteYaml } from "@/lib/quote-yaml";
import { QUOTE_YAML_EXAMPLE } from "@/lib/quote-yaml-example";
import { draftItemsToCalc } from "@/features/documents/mappers";
import { newItem } from "@/features/documents/types";

/** QUOTE_PARTS: mehrteiliges Angebot mit Teilen, Abschnitten, Richtwerten und Listen */
export type PreviewKind = "INVOICE" | "QUOTE" | "QUOTE_PARTS";

/** Realistische Beispieldaten für Vorlagen-Vorschau und Galerie. */
export function sampleDocument(previewKind: PreviewKind, company: CompanySettingsData | null): RenderInput {
  const kind = previewKind === "INVOICE" ? "INVOICE" : "QUOTE";
  const template = (kind === "INVOICE" ? company?.invoiceNumberTemplate : company?.quoteNumberTemplate) ?? DEFAULT_NUMBER_TEMPLATES[kind];
  const code = company?.companyShortCode ?? suggestCompanyCode(company?.companyName);
  return {
    kind,
    number: renderNumber(template, { company: code, customer: "NM", date: new Date(2026, 10, 11, 12) }, kind === "INVOICE" ? 3 : 1),
    isDraft: false,
    issueDate: "2026-11-11",
    serviceDateStart: "2026-11-02",
    serviceDateEnd: "2026-11-10",
    dueDate: "2026-11-25",
    validUntil: "2026-12-11",
    buyer: {
      name: "Nordlicht Medien GmbH",
      contact: "z. Hd. Frau Anna Berger",
      street: "Hafenstraße 8",
      zip: "20457",
      city: "Hamburg",
      countryCode: "DE",
      vatId: "",
      email: "",
      customerNumber: "K-10001",
    },
    items: [
      { articleNumber: "UX-WS", title: "Konzeptions-Workshop", description: "Zielgruppen, Informationsarchitektur und Wireframes", quantity: 8, unitCode: "HUR", unitPrice: 120, discountPercent: 0, taxRate: 19, taxCategory: "S" },
      { articleNumber: "WEB-DSG", title: "Webdesign Unternehmensseite", description: "Responsives Design für sechs Seitentemplates inkl. Styleguide", quantity: 1, unitCode: "LS", unitPrice: 3200, discountPercent: 10, taxRate: 19, taxCategory: "S" },
      { articleNumber: "HOST-12", title: "Managed Hosting", description: "Laufzeit 01.12.2026 – 30.11.2027", quantity: 12, unitCode: "MON", unitPrice: 29, discountPercent: 0, taxRate: 19, taxCategory: "S" },
      { articleNumber: "BK-DS", title: "Fachbuch „Design Systems“", description: "", quantity: 2, unitCode: "C62", unitPrice: 39.9, discountPercent: 0, taxRate: 7, taxCategory: "S" },
    ],
    introText: null,
    closingText: null,
    leitwegId: "",
    purchaseOrderReference: "",
    taxExemptionReason: "",
    ...(previewKind === "QUOTE_PARTS" ? buildMultipart(company) : {}),
  };
}

/** Mehrteiliges Angebot wie aus dem YAML-Import (gleiche Daten wie das Beispiel-YAML) */
function buildMultipart(company: CompanySettingsData | null): Pick<RenderInput, "items" | "structure" | "smallBusiness" | "introText"> {
  const q = parseQuoteYaml(QUOTE_YAML_EXAMPLE, { rates: {}, paymentTermDays: company?.paymentTermDays ?? 14, smallBusiness: !!company?.isSmallBusiness });
  const items = draftItemsToCalc(q.items.map((it) => ({ ...newItem(company?.isSmallBusiness ? "0" : "19"), ...it })));
  return { items, structure: q.structure, introText: q.introText };
}
