import { create } from "xmlbuilder2";
import type { XMLBuilder } from "xmlbuilder2/lib/interfaces";
import { calculate, type TaxCategory, xmlAmount, xmlQuantity } from "./calc";

/**
 * XRechnung 3.0 – UBL 2.1 Invoice nach EN 16931 (CIUS XRechnung, KoSIT).
 *
 * Elementreihenfolge folgt strikt den xsd:sequence-Definitionen von UBL 2.1
 * (UBL-Invoice-2.1.xsd / UBL-CommonAggregateComponents-2.1.xsd).
 * Beträge stammen ausschließlich aus lib/calc.ts – identisch zu Vorschau und PDF.
 */

export const XRECHNUNG_CUSTOMIZATION_ID = "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0";
export const PEPPOL_PROFILE_ID = "urn:fdc:peppol.eu:2017:poacc:billing:01:1.0";

const NS_INVOICE = "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2";
const NS_CAC = "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2";
const NS_CBC = "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2";

export type XRechnungParty = {
  name: string;
  street: string;
  zip: string;
  city: string;
  countryCode: string;
  vatId?: string | null;
  email?: string | null;
};

export type XRechnungSeller = XRechnungParty & {
  taxNumber?: string | null;
  legalForm?: string | null;
  registerCourt?: string | null;
  registerNumber?: string | null;
  contactName?: string | null;
  phone?: string | null;
  iban?: string | null;
  bic?: string | null;
  accountHolder?: string | null;
  isSmallBusiness?: boolean;
};

export type XRechnungBuyer = XRechnungParty & {
  contact?: string | null;
  leitwegId?: string | null;
  /** Kundennummer (Rückfall für die Käuferreferenz BT-10) */
  customerNumber?: string | null;
};

export type XRechnungItem = {
  articleNumber?: string | null;
  title: string;
  description?: string | null;
  quantity: number;
  unitCode: string;
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
  taxCategory: TaxCategory;
};

export type XRechnungInput = {
  /** 380 = Handelsrechnung (Standard), 384 = Rechnungskorrektur/Storno (UNTDID 1001) */
  typeCode?: "380" | "384";
  /** BG-3: Bezug auf eine vorausgegangene Rechnung (Pflicht bei 384) */
  precedingInvoice?: { number: string; issueDate: string } | null;
  number: string;
  issueDate: string; // YYYY-MM-DD
  dueDate?: string | null;
  serviceDateStart?: string | null;
  serviceDateEnd?: string | null;
  currency?: string;
  buyerReference?: string | null; // BT-10 (Leitweg-ID hat Vorrang)
  purchaseOrderReference?: string | null; // BT-13
  salesOrderReference?: string | null; // BT-14
  contractReference?: string | null; // BT-12
  paymentTermsText?: string | null; // BT-20
  paymentMeansCode?: string | null; // BT-81
  paymentReference?: string | null; // BT-83
  taxExemptionReason?: string | null; // BT-120
  /** Sprache der Rechnung – bestimmt den Text des Reverse-Charge-Hinweises (BT-120) */
  language?: "DE" | "EN";
  note?: string | null; // BT-22
  seller: XRechnungSeller;
  buyer: XRechnungBuyer;
  items: XRechnungItem[];
};

/** Nicht-Standard-Kategorien: Befreiungsgrund-Code (VATEX) und Standardtext (BT-121 / BT-120). */
const EXEMPTION: Partial<Record<TaxCategory, { code?: string; text: string }>> = {
  E: { text: "Steuerfreie Leistung" },
  AE: { code: "VATEX-EU-AE", text: "Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge)" },
  K: { code: "VATEX-EU-IC", text: "Steuerfreie innergemeinschaftliche Lieferung" },
  G: { code: "VATEX-EU-G", text: "Steuerfreie Ausfuhrlieferung" },
  O: { code: "VATEX-EU-O", text: "Nicht steuerbar" },
};

/** BT-120 im Kleinunternehmer-Fall (Kategorie E). Auf dem PDF steht der kürzere Pflichthinweis aus render-model.ts. */
export const SMALL_BUSINESS_TEXT = "Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG";

/**
 * Befreiungsgrund je Steuerkategorie (BT-121 Code, BT-120 Text), gemeinsam für XRechnung (UBL) und ZUGFeRD (CII).
 * S und Z haben keinen. Kleinunternehmer: § 19 nur für steuerbefreite Positionen, Reverse Charge (AE) behält seinen Hinweis.
 */
export function taxExemption(category: TaxCategory, input: Pick<XRechnungInput, "language" | "taxExemptionReason" | "seller">): { code?: string; text?: string } {
  if (category === "S" || category === "Z") return {};
  const ex = EXEMPTION[category];
  const text =
    category === "AE"
      ? input.language === "EN"
        ? "Reverse Charge – VAT payable by the recipient (Art. 196 Council Directive 2006/112/EC)."
        : "Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge gemäß § 13b UStG)."
      : input.seller.isSmallBusiness
        ? SMALL_BUSINESS_TEXT
        : category === "E"
          ? input.taxExemptionReason || ex?.text
          : ex?.text;
  return { code: ex?.code, text: text || undefined };
}

/** Effektive BT-10: Leitweg-ID vor freier Käuferreferenz. */
export type BuyerReferenceSource = "leitweg" | "manual" | "order" | "customer" | "number";

/**
 * Käuferreferenz BT-10 ist in der XRechnung immer Pflicht (BR-DE-15), auch bei normalen Firmenkunden.
 * Rangfolge: Leitweg-ID (Behörden) → eigene Käuferreferenz → Bestellnummer des Kunden (BT-13) → Kundennummer →
 * Rechnungsnummer. Die Rechnungsnummer gibt es immer, damit entsteht für jede Rechnung eine gültige XML.
 * Die Auflösung passiert beim Erzeugen der XML, nichts wird am Dokument gespeichert (Festgeschriebenes bleibt unberührt).
 */
type BuyerReferenceInput = Pick<XRechnungInput, "buyer" | "buyerReference" | "purchaseOrderReference"> & { number?: string | null };

export function buyerReferenceOf(i: BuyerReferenceInput): { value: string; source: BuyerReferenceSource } {
  const pick: [BuyerReferenceSource, string | null | undefined][] = [
    ["leitweg", i.buyer.leitwegId],
    ["manual", i.buyerReference],
    ["order", i.purchaseOrderReference],
    ["customer", i.buyer.customerNumber],
    ["number", i.number],
  ];
  for (const [source, v] of pick) if (v?.trim()) return { value: v.trim(), source };
  return { value: "", source: "number" };
}

export const resolveBuyerReference = (i: BuyerReferenceInput) => buyerReferenceOf(i).value;

/**
 * Verkäuferkennung BT-29: Der Verkäufer muss erkennbar sein über BT-29, BT-30 (Register) oder BT-31 (USt-IdNr.)
 * (BR-CO-26). Kleinunternehmer ohne USt-IdNr. und ohne Handelsregister haben nur die Steuernummer (BT-32), die
 * dafür nicht zählt; dann steht sie zusätzlich als Verkäuferkennung da.
 */
export function sellerIdentifier(s: Pick<XRechnungSeller, "vatId" | "registerNumber" | "taxNumber">): string | null {
  if (s.vatId?.trim() || s.registerNumber?.trim()) return null;
  return s.taxNumber?.replace(/\s+/g, "") || null;
}

export function generateXRechnung(input: XRechnungInput): string {
  const currency = input.currency ?? "EUR";
  const calc = calculate(input.items, { smallBusiness: input.seller.isSmallBusiness });
  const amount = (parent: XMLBuilder, name: string, value: number) =>
    cbc(parent, name, xmlAmount(value), { currencyID: currency });

  const doc = create({ version: "1.0", encoding: "UTF-8" });
  const inv = doc.ele(NS_INVOICE, "Invoice").att("http://www.w3.org/2000/xmlns/", "xmlns:cac", NS_CAC).att("http://www.w3.org/2000/xmlns/", "xmlns:cbc", NS_CBC);

  cbc(inv, "CustomizationID", XRECHNUNG_CUSTOMIZATION_ID);
  cbc(inv, "ProfileID", PEPPOL_PROFILE_ID);
  cbc(inv, "ID", input.number); // BT-1
  cbc(inv, "IssueDate", input.issueDate); // BT-2
  if (input.dueDate) cbc(inv, "DueDate", input.dueDate); // BT-9
  cbc(inv, "InvoiceTypeCode", input.typeCode ?? "380"); // BT-3 (380 Rechnung, 384 Korrektur/Storno)
  if (input.note) cbc(inv, "Note", input.note); // BT-22
  cbc(inv, "DocumentCurrencyCode", currency); // BT-5
  cbc(inv, "BuyerReference", resolveBuyerReference(input)); // BT-10

  // BG-14 Rechnungszeitraum (nur bei echtem Zeitraum, sonst BT-72 Lieferdatum)
  const hasPeriod = !!(input.serviceDateStart && input.serviceDateEnd && input.serviceDateEnd !== input.serviceDateStart);
  if (hasPeriod) {
    const p = cac(inv, "InvoicePeriod");
    cbc(p, "StartDate", input.serviceDateStart!);
    cbc(p, "EndDate", input.serviceDateEnd!);
  }

  if (input.purchaseOrderReference || input.salesOrderReference) {
    const o = cac(inv, "OrderReference");
    cbc(o, "ID", input.purchaseOrderReference || "NA"); // BT-13 (Pflichtelement in UBL)
    if (input.salesOrderReference) cbc(o, "SalesOrderID", input.salesOrderReference); // BT-14
  }
  // BG-3 Vorausgegangene Rechnung (bei Storno/Korrektur) – Reihenfolge laut UBL: nach OrderReference
  if (input.precedingInvoice) {
    const ref = cac(cac(inv, "BillingReference"), "InvoiceDocumentReference");
    cbc(ref, "ID", input.precedingInvoice.number); // BT-25
    cbc(ref, "IssueDate", input.precedingInvoice.issueDate); // BT-26
  }
  if (input.contractReference) cbc(cac(inv, "ContractDocumentReference"), "ID", input.contractReference); // BT-12

  // BG-4 Verkäufer
  const s = input.seller;
  const sp = cac(cac(inv, "AccountingSupplierParty"), "Party");
  if (s.email) cbc(sp, "EndpointID", s.email, { schemeID: "EM" }); // BT-34
  const sellerId = sellerIdentifier(s);
  if (sellerId) cbc(cac(sp, "PartyIdentification"), "ID", sellerId); // BT-29 (BR-CO-26)
  address(sp, s);
  if (s.vatId) taxScheme(sp, s.vatId, "VAT"); // BT-31
  if (s.taxNumber) taxScheme(sp, s.taxNumber, "FC"); // BT-32
  const sle = cac(sp, "PartyLegalEntity");
  cbc(sle, "RegistrationName", s.name); // BT-27
  if (s.registerNumber) cbc(sle, "CompanyID", s.registerNumber); // BT-30
  const legalInfo = [s.legalForm, s.registerCourt, s.registerNumber].filter(Boolean).join(", ");
  if (legalInfo) cbc(sle, "CompanyLegalForm", legalInfo); // BT-33
  const sc = cac(sp, "Contact"); // BG-6 (BR-DE-2)
  cbc(sc, "Name", s.contactName || s.name); // BT-41
  if (s.phone) cbc(sc, "Telephone", s.phone); // BT-42
  if (s.email) cbc(sc, "ElectronicMail", s.email); // BT-43

  // BG-7 Käufer
  const b = input.buyer;
  const bp = cac(cac(inv, "AccountingCustomerParty"), "Party");
  if (b.leitwegId) cbc(bp, "EndpointID", b.leitwegId, { schemeID: "0204" }); // BT-49 (Leitweg-ID)
  else if (b.email) cbc(bp, "EndpointID", b.email, { schemeID: "EM" });
  if (b.customerNumber?.trim()) cbc(cac(bp, "PartyIdentification"), "ID", b.customerNumber.trim()); // BT-46
  address(bp, b);
  if (b.vatId) taxScheme(bp, b.vatId, "VAT"); // BT-48
  cbc(cac(bp, "PartyLegalEntity"), "RegistrationName", b.name); // BT-44
  if (b.contact || b.email) {
    const bc = cac(bp, "Contact");
    if (b.contact) cbc(bc, "Name", b.contact.replace(/^z\.\s?Hd\.\s*/i, "")); // BT-56
    if (b.email) cbc(bc, "ElectronicMail", b.email); // BT-58
  }

  // BG-13 Lieferung
  if (!hasPeriod && input.serviceDateStart) cbc(cac(inv, "Delivery"), "ActualDeliveryDate", input.serviceDateStart); // BT-72

  // BG-16 Zahlungsanweisungen
  const pm = cac(inv, "PaymentMeans");
  cbc(pm, "PaymentMeansCode", input.paymentMeansCode || "58"); // BT-81
  cbc(pm, "PaymentID", input.paymentReference || input.number); // BT-83
  if (s.iban) {
    const acc = cac(pm, "PayeeFinancialAccount");
    cbc(acc, "ID", s.iban.replace(/\s+/g, "")); // BT-84
    if (s.accountHolder || s.name) cbc(acc, "Name", s.accountHolder || s.name); // BT-85
    if (s.bic) cbc(cac(acc, "FinancialInstitutionBranch"), "ID", s.bic); // BT-86
  }
  if (input.paymentTermsText) cbc(cac(inv, "PaymentTerms"), "Note", input.paymentTermsText); // BT-20

  // BG-23 Umsatzsteueraufschlüsselung
  const tt = cac(inv, "TaxTotal");
  amount(tt, "TaxAmount", calc.tax); // BT-110
  for (const t of calc.taxes) {
    const st = cac(tt, "TaxSubtotal");
    amount(st, "TaxableAmount", t.base); // BT-116
    amount(st, "TaxAmount", t.tax); // BT-117
    const cat = cac(st, "TaxCategory");
    cbc(cat, "ID", t.category); // BT-118
    cbc(cat, "Percent", xmlQuantity(t.rate)); // BT-119
    const ex = taxExemption(t.category, input);
    if (ex.code) cbc(cat, "TaxExemptionReasonCode", ex.code); // BT-121
    if (ex.text) cbc(cat, "TaxExemptionReason", ex.text); // BT-120
    cbc(cac(cat, "TaxScheme"), "ID", "VAT");
  }

  // BG-22 Gesamtbeträge
  const lmt = cac(inv, "LegalMonetaryTotal");
  amount(lmt, "LineExtensionAmount", calc.net); // BT-106
  amount(lmt, "TaxExclusiveAmount", calc.net); // BT-109
  amount(lmt, "TaxInclusiveAmount", calc.gross); // BT-112
  amount(lmt, "PayableAmount", calc.gross); // BT-115

  // BG-25 Rechnungspositionen
  input.items.forEach((it, i) => {
    const line = calc.lines[i];
    const il = cac(inv, "InvoiceLine");
    cbc(il, "ID", String(i + 1)); // BT-126
    cbc(il, "InvoicedQuantity", xmlQuantity(it.quantity), { unitCode: it.unitCode }); // BT-129/130
    amount(il, "LineExtensionAmount", line.net); // BT-131
    // Auch negative Rabatte (Storno einer rabattierten Position) ausweisen, sonst stimmt BT-131 nicht
    if (line.discount !== 0) {
      const ac = cac(il, "AllowanceCharge"); // BG-27
      cbc(ac, "ChargeIndicator", "false");
      cbc(ac, "AllowanceChargeReasonCode", "95"); // BT-140 Rabatt
      cbc(ac, "AllowanceChargeReason", "Rabatt"); // BT-139
      cbc(ac, "MultiplierFactorNumeric", xmlQuantity(it.discountPercent)); // BT-138
      amount(ac, "Amount", line.discount); // BT-136
      amount(ac, "BaseAmount", line.gross); // BT-137
    }
    const item = cac(il, "Item");
    if (it.description) cbc(item, "Description", it.description); // BT-154
    cbc(item, "Name", it.title); // BT-153
    if (it.articleNumber) cbc(cac(item, "SellersItemIdentification"), "ID", it.articleNumber); // BT-155
    const ctc = cac(item, "ClassifiedTaxCategory");
    cbc(ctc, "ID", line.taxCategory); // BT-151
    cbc(ctc, "Percent", xmlQuantity(line.taxRate)); // BT-152
    cbc(cac(ctc, "TaxScheme"), "ID", "VAT");
    cbc(cac(il, "Price"), "PriceAmount", xmlQuantity(it.unitPrice), { currencyID: currency }); // BT-146 (bis 4 Nachkommastellen)
  });

  return doc.end({ prettyPrint: true, indent: "  " });
}

/* ── Hilfsfunktionen ─────────────────────────────────────────── */

function cbc(parent: XMLBuilder, name: string, text: string, attrs?: Record<string, string>) {
  const el = parent.ele(NS_CBC, `cbc:${name}`);
  if (attrs) for (const [k, v] of Object.entries(attrs)) el.att(k, v);
  el.txt(text);
  return el;
}

function cac(parent: XMLBuilder, name: string) {
  return parent.ele(NS_CAC, `cac:${name}`);
}

function address(party: XMLBuilder, p: XRechnungParty) {
  const a = cac(party, "PostalAddress"); // BG-5 / BG-8
  if (p.street) cbc(a, "StreetName", p.street);
  if (p.city) cbc(a, "CityName", p.city);
  if (p.zip) cbc(a, "PostalZone", p.zip);
  cbc(cac(a, "Country"), "IdentificationCode", (p.countryCode || "DE").toUpperCase());
}

function taxScheme(party: XMLBuilder, id: string, scheme: "VAT" | "FC") {
  const pts = cac(party, "PartyTaxScheme");
  cbc(pts, "CompanyID", id.replace(/\s+/g, ""));
  cbc(cac(pts, "TaxScheme"), "ID", scheme);
}
