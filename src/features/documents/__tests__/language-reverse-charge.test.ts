import { describe, expect, it } from "vitest";
import type { CompanySettingsData } from "@/features/settings/queries";
import { customerSchema } from "@/features/customers/schema";
import { buildRenderModel, type RenderInput } from "@/features/templates/render-model";
import { TEMPLATE_DEFAULTS } from "@/features/templates/types";
import { calculate } from "@/lib/calc";
import { generateXRechnung, type XRechnungInput } from "@/lib/xrechnung";
import { docTexts } from "@/lib/doc-i18n";
import { checkXRechnung } from "@/lib/xrechnung-check";
import { validateXRechnungXml } from "@/lib/xrechnung-validator";
import { buildEmail } from "../email-text";
import { finalizeRequirements } from "../requirements";
import type { DocumentDraft, DraftItem } from "../types";

const company = {
  companyName: "Erika Muster", ownerName: "Erika Muster", legalForm: null, street: "Musterstraße 1", zip: "12345", city: "Berlin", countryCode: "DE",
  phone: "+49 30 1234567", email: "mail@example.com", website: null, taxOffice: "Musterstadt", taxNumber: "30/123/45678", vatId: "DE123456789",
  registerCourt: null, registerNumber: null, bankName: "Musterbank", bic: "COBADEFFXXX", iban: "DE89370400440532013000", accountHolder: "Erika Muster",
  isSmallBusiness: true,
} as unknown as CompanySettingsData;

const buyer = { name: "Acme Studio BV", contact: "Ms Jane Doe", street: "Keizersgracht 1", zip: "1015 CJ", city: "Amsterdam", countryCode: "NL", vatId: "NL123456789B01", email: "billing@acme.example", customerNumber: "K-10007" };
const rcItem = { articleNumber: "", title: "Workshop", description: "", quantity: 8, unitCode: "HUR", unitPrice: 100, discountPercent: 0, taxRate: 0, taxCategory: "AE" as const };
const doc = (p: Partial<RenderInput> = {}): RenderInput => ({
  kind: "INVOICE", number: "EM-R-20261113-0001", isDraft: false, issueDate: "2026-11-13", serviceDateStart: "2026-11-02", serviceDateEnd: "2026-11-06",
  dueDate: "2026-11-27", validUntil: "", buyer, items: [rcItem], introText: null, closingText: null, leitwegId: "", purchaseOrderReference: "", taxExemptionReason: "",
  ...p,
});

describe("Englische Dokumente", () => {
  const m = buildRenderModel(TEMPLATE_DEFAULTS, company, doc({ language: "EN", items: [{ ...rcItem, taxCategory: "E", unitPrice: 1190 }] }));

  it("feste Beschriftungen, Zahlen und Datum auf Englisch", () => {
    expect(m.title).toBe("Invoice");
    expect(m.info.map(([k]) => k)).toEqual(["Invoice No.", "Invoice Date", "Customer No.", "Customer VAT ID", "Date of Supply", "Due Date", "Contact"]);
    expect(m.info[1][1]).toBe("13/11/2026");
    expect(m.info[4][1]).toBe("02/11 – 06/11/2026");
    expect(m.columns.map((c) => c.label)).toEqual(["No.", "Description", "Quantity", "Unit", "Unit Price", "Total"]);
    expect(m.rows[0].kind === "item" && [m.rows[0].cells.unit, m.rows[0].cells.price]).toEqual(["hrs", "€1,190.00"]);
    expect(m.grossLabel).toBe("Total Amount");
    expect(m.grossValue).toBe("€9,520.00");
    expect(docTexts(m.language).page(1, 2)).toBe("Page 1 of 2");
    expect(m.salutation).toBe("Dear Ms Doe,");
    expect(m.signoff).toBe("Kind regards");
    expect(m.intro).toBe("Thank you for your order. I am invoicing the following services:");
    expect(m.buyerLines.at(-1)).toBe("NETHERLANDS");
  });

  it("Angebot und Gutschrift heißen Quote und Credit Note", () => {
    expect(buildRenderModel(TEMPLATE_DEFAULTS, company, doc({ language: "EN", kind: "QUOTE" })).title).toBe("Quote");
    expect(buildRenderModel(TEMPLATE_DEFAULTS, company, doc({ language: "EN", kind: "CANCELLATION" })).title).toBe("Credit Note");
    expect(buildRenderModel(TEMPLATE_DEFAULTS, company, doc()).title).toBe("Rechnung");
  });

  it("E-Mail-Text auf Englisch, Ich-Form", () => {
    const mail = buildEmail({ type: "INVOICE", number: "EM-R-20261113-0001", salutation: "Dear Ms Doe,", subject: "Workshop", gross: 800, open: 800, dueDate: "2026-11-27", validUntil: null, iban: "DE89370400440532013000", sourceNumber: null, withXml: true, senderName: "Erika Muster", companyName: "Erika Muster", language: "EN" });
    expect(mail.subject).toBe("Invoice EM-R-20261113-0001 from Erika Muster");
    expect(mail.body).toContain("Please find attached my invoice EM-R-20261113-0001 for “Workshop” amounting to €800.00.");
    expect(mail.body).toContain("Please transfer the amount by 27/11/2026 to the following account:");
    expect(mail.body).toMatch(/Kind regards\nErika Muster$/);
  });
});

describe("EU Reverse Charge", () => {
  it("0 %, Steuerkategorie AE – auch als Kleinunternehmer – mit Pflichthinweis statt § 19", () => {
    const calc = calculate([rcItem], { smallBusiness: true });
    expect(calc.lines[0].taxCategory).toBe("AE");
    expect(calc.tax).toBe(0);
    const en = buildRenderModel(TEMPLATE_DEFAULTS, company, doc({ language: "EN" }));
    expect(en.notes).toEqual(["Reverse Charge – VAT payable by the recipient (Art. 196 Council Directive 2006/112/EC)."]);
    const de = buildRenderModel(TEMPLATE_DEFAULTS, { ...company, isSmallBusiness: false } as CompanySettingsData, doc());
    expect(de.notes).toEqual(["Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge gemäß § 13b UStG)."]);
    expect(de.totals.some((t) => /USt\./.test(t.label))).toBe(false);
    expect(de.info).toContainEqual(["USt-IdNr. Kunde", "NL123456789B01"]);
  });

  it("XRechnung: Kategorie AE, VATEX-EU-AE, USt-IdNrn. von Verkäufer und Käufer – ohne Fehler", () => {
    const input: XRechnungInput = {
      number: "EM-R-20261113-0001", issueDate: "2026-11-13", dueDate: "2026-11-27", serviceDateStart: "2026-11-02", serviceDateEnd: "2026-11-06",
      buyerReference: "PO-4711", language: "EN",
      seller: { name: "Erika Muster", street: "Musterstraße 1", zip: "12345", city: "Berlin", countryCode: "DE", vatId: "DE123456789", taxNumber: "30/123/45678", email: "mail@example.com", phone: "+49 30 1234567", contactName: "Erika Muster", iban: "DE89370400440532013000", bic: "COBADEFFXXX", accountHolder: "Erika Muster", isSmallBusiness: true },
      buyer: { name: buyer.name, street: buyer.street, zip: buyer.zip, city: buyer.city, countryCode: "NL", vatId: buyer.vatId, email: buyer.email },
      items: [rcItem],
    };
    expect(checkXRechnung(input).filter((c) => !c.ok && c.level === "error")).toEqual([]);
    const xml = generateXRechnung(input);
    expect(xml).toMatch(/<cac:ClassifiedTaxCategory>\s*<cbc:ID>AE<\/cbc:ID>/);
    expect(xml).toContain("<cbc:TaxExemptionReasonCode>VATEX-EU-AE</cbc:TaxExemptionReasonCode>");
    expect(xml).toContain("Reverse Charge – VAT payable by the recipient (Art. 196 Council Directive 2006/112/EC).");
    expect(xml).not.toContain("§ 19 UStG");
    expect(xml).toContain("<cbc:CompanyID>DE123456789</cbc:CompanyID>");
    expect(xml).toContain("<cbc:CompanyID>NL123456789B01</cbc:CompanyID>");
    expect(validateXRechnungXml(xml, { smallBusiness: true }).issues.filter((i) => i.level === "error")).toEqual([]);
    // Ohne eigene USt-IdNr. meldet der Check einen Fehler (BR-AE-02)
    expect(checkXRechnung({ ...input, seller: { ...input.seller, vatId: null } }).some((c) => c.id === "seller-vat-rc" && !c.ok)).toBe(true);
  });

  it("Festschreiben verlangt beide USt-IdNrn. – auch als Kleinunternehmer", () => {
    const item: DraftItem = { key: "1", articleNumber: "", title: "Workshop", description: "", quantity: "8", unitCode: "HUR", unitPrice: "100", discountPercent: "", taxRate: "0", taxCategory: "AE", section: "", estimate: false, quantityMax: "" };
    const draft: DocumentDraft = {
      type: "INVOICE", customerId: null, buyer: { ...buyer, vatId: "" }, templateId: null, issueDate: "2026-11-13", serviceDateStart: "2026-11-02", serviceDateEnd: "",
      dueDate: "2026-11-27", validUntil: "", subject: "", introText: "", closingText: "", items: [item], leitwegId: "", buyerReference: "", purchaseOrderReference: "",
      salesOrderReference: "", contractReference: "", paymentTermsText: "", paymentMeansCode: "58", paymentReference: "", taxExemptionReason: "", structure: null, language: "EN", addressForm: "SIE",
    };
    const seller = { companyName: "Erika Muster", street: "Weg 1", zip: "12345", city: "Berlin", vatId: null, taxNumber: "30/123/45678", isSmallBusiness: true };
    const msgs = finalizeRequirements(draft, seller).map((r) => r.message).join(" ");
    expect(msgs).toMatch(/USt-IdNr\. des Empfängers fehlt/);
    expect(msgs).toMatch(/brauchen deine USt-IdNr/);
    expect(finalizeRequirements({ ...draft, buyer }, { ...seller, vatId: "DE123456789" })).toEqual([]);
  });

  it("Kunde mit Reverse Charge braucht USt-IdNr. und Sitz im Ausland", () => {
    const base = { type: "COMPANY", companyName: "Acme", countryCode: "NL", language: "EN", reverseCharge: "on" };
    expect(customerSchema.safeParse(base).success).toBe(false);
    expect(customerSchema.safeParse({ ...base, vatId: "NL123456789B01" }).success).toBe(true);
    expect(customerSchema.safeParse({ ...base, vatId: "DE123456789", countryCode: "DE" }).success).toBe(false);
    expect(customerSchema.parse({ type: "COMPANY", companyName: "Muster" }).language).toBe("DE");
  });
});
