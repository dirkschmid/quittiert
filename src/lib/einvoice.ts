import { convert } from "xmlbuilder2";

/**
 * Strukturierte E-Rechnungen lesen: XRechnung/EN 16931 in UBL-Syntax (Invoice, CreditNote)
 * und in CII-Syntax (CrossIndustryInvoice, auch ZUGFeRD/Factur-X). Ergebnis ist ein
 * syntaxunabhängiges Modell – Grundlage für Belegerfassung, Ansicht und Validator.
 *
 * Keine Heuristik: Was in der XML steht, wird übernommen; fehlt ein Feld, bleibt es leer.
 */

export type EInvoiceSyntax = "UBL" | "CII";

export type EInvoiceParty = {
  name: string;
  street: string;
  additionalStreet: string;
  zip: string;
  city: string;
  countryCode: string;
  vatId: string;
  taxNumber: string;
  contactName: string;
  phone: string;
  email: string;
  /** Elektronische Adresse (BT-34 / BT-49) */
  endpoint: string;
  /** Kennung oder Registernummer (BT-29/BT-30, beim Käufer BT-46/BT-47) */
  legalId: string;
};

export type EInvoiceLine = {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unitCode: string;
  unitPrice: number;
  net: number;
  taxCategory: string;
  taxRate: number;
};

export type EInvoiceTax = { category: string; rate: number; base: number; tax: number; exemptionReason: string };

export type EInvoice = {
  syntax: EInvoiceSyntax;
  customizationId: string;
  typeCode: string;
  isCreditNote: boolean;
  number: string;
  issueDate: string | null;
  dueDate: string | null;
  serviceDateStart: string | null;
  serviceDateEnd: string | null;
  currency: string;
  buyerReference: string;
  orderReference: string;
  precedingInvoice: string;
  notes: string[];
  seller: EInvoiceParty;
  buyer: EInvoiceParty;
  lines: EInvoiceLine[];
  taxes: EInvoiceTax[];
  totals: { lineNet: number; net: number; tax: number; gross: number; prepaid: number; payable: number };
  payment: { meansCode: string; iban: string; bic: string; accountName: string; reference: string; terms: string };
};

type Node = Record<string, unknown>;
const arr = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
const txt = (v: unknown): string => {
  if (v == null) return "";
  if (Array.isArray(v)) return txt(v[0]);
  if (typeof v === "string" || typeof v === "number") return String(v).trim();
  if (typeof v === "object" && "#" in (v as Node)) return txt((v as Node)["#"]);
  return "";
};
const attr = (v: unknown, name: string): string => {
  const n = Array.isArray(v) ? v[0] : v;
  return n && typeof n === "object" ? String((n as Node)[`@${name}`] ?? "") : "";
};
const at = (n: unknown, ...path: string[]): unknown =>
  path.reduce<unknown>((cur, k) => (cur && typeof cur === "object" ? (Array.isArray(cur) ? (cur[0] as Node)?.[k] : (cur as Node)[k]) : undefined), n);
const num = (v: unknown): number => {
  const n = Number(txt(v));
  return Number.isFinite(n) ? n : 0;
};
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** Namespace-Präfixe entfernen, damit UBL (cbc:/cac:) und CII (rsm:/ram:/udt:) gleich lesbar sind. */
function toObject(xml: string): Node {
  const clean = xml.replace(/^﻿/, "").replace(/<(\/?)[A-Za-z0-9_.-]+:/g, "<$1").replace(/\s(xmlns(:[A-Za-z0-9_.-]+)?|[A-Za-z0-9_.-]+:schemaLocation)="[^"]*"/g, "");
  return convert(clean, { format: "object" }) as Node;
}

/** Erkennt die Syntax am Wurzelelement – ohne vollständiges Parsen. */
export function detectEInvoiceSyntax(xml: string): EInvoiceSyntax | null {
  const head = xml.replace(/^﻿/, "").replace(/<\?xml[^>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, "").trimStart().slice(0, 400);
  const root = /^<(?:[A-Za-z0-9_.-]+:)?([A-Za-z]+)[\s>/]/.exec(head)?.[1];
  if (root === "Invoice" || root === "CreditNote") return "UBL";
  if (root === "CrossIndustryInvoice") return "CII";
  return null;
}

export class EInvoiceError extends Error {}

export function parseEInvoice(xml: string): EInvoice {
  const syntax = detectEInvoiceSyntax(xml);
  if (!syntax) throw new EInvoiceError("Keine E-Rechnung: Die XML hat weder ein UBL- (Invoice/CreditNote) noch ein CII-Wurzelelement (CrossIndustryInvoice).");
  let doc: Node;
  try {
    doc = toObject(xml);
  } catch {
    throw new EInvoiceError("Die XML-Datei ist beschädigt und lässt sich nicht lesen.");
  }
  return syntax === "UBL" ? parseUbl(doc) : parseCii(doc);
}

// ── UBL 2.1 ───────────────────────────────────────────────────

function ublParty(p: unknown): EInvoiceParty {
  const party = at(p, "Party");
  const schemes = arr(at(party, "PartyTaxScheme") as Node | Node[]);
  const scheme = (id: string) => txt(at(schemes.find((s) => txt(at(s, "TaxScheme", "ID")).toUpperCase() === id), "CompanyID"));
  return {
    name: txt(at(party, "PartyLegalEntity", "RegistrationName")) || txt(at(party, "PartyName", "Name")),
    street: txt(at(party, "PostalAddress", "StreetName")),
    additionalStreet: txt(at(party, "PostalAddress", "AdditionalStreetName")),
    zip: txt(at(party, "PostalAddress", "PostalZone")),
    city: txt(at(party, "PostalAddress", "CityName")),
    countryCode: txt(at(party, "PostalAddress", "Country", "IdentificationCode")),
    vatId: scheme("VAT"),
    taxNumber: scheme("FC") || (schemes.length === 1 && !scheme("VAT") ? txt(at(schemes[0], "CompanyID")) : ""),
    contactName: txt(at(party, "Contact", "Name")),
    phone: txt(at(party, "Contact", "Telephone")),
    email: txt(at(party, "Contact", "ElectronicMail")),
    endpoint: txt(at(party, "EndpointID")),
    legalId: txt(at(party, "PartyIdentification", "ID")) || txt(at(party, "PartyLegalEntity", "CompanyID")),
  };
}

function parseUbl(doc: Node): EInvoice {
  const isCreditNote = "CreditNote" in doc;
  const root = (doc.Invoice ?? doc.CreditNote) as Node;
  const lineKey = isCreditNote ? "CreditNoteLine" : "InvoiceLine";
  const qtyKey = isCreditNote ? "CreditedQuantity" : "InvoicedQuantity";
  const means = arr(root.PaymentMeans as Node | Node[])[0];
  const taxTotal = arr(root.TaxTotal as Node | Node[]).find((t) => arr(at(t, "TaxSubtotal") as Node | Node[]).length) ?? arr(root.TaxTotal as Node | Node[])[0];
  const totals = root.LegalMonetaryTotal;
  return {
    syntax: "UBL",
    customizationId: txt(root.CustomizationID),
    typeCode: txt(root.InvoiceTypeCode) || txt(root.CreditNoteTypeCode) || (isCreditNote ? "381" : "380"),
    isCreditNote: isCreditNote || txt(root.InvoiceTypeCode) === "381",
    number: txt(root.ID),
    issueDate: txt(root.IssueDate) || null,
    dueDate: txt(root.DueDate) || txt(at(means, "PaymentDueDate")) || null,
    serviceDateStart: txt(at(root, "InvoicePeriod", "StartDate")) || txt(at(root, "Delivery", "ActualDeliveryDate")) || null,
    serviceDateEnd: txt(at(root, "InvoicePeriod", "EndDate")) || null,
    currency: txt(root.DocumentCurrencyCode) || "EUR",
    buyerReference: txt(root.BuyerReference),
    orderReference: txt(at(root, "OrderReference", "ID")),
    precedingInvoice: txt(at(root, "BillingReference", "InvoiceDocumentReference", "ID")),
    notes: arr(root.Note as unknown).map(txt).filter(Boolean),
    seller: ublParty(root.AccountingSupplierParty),
    buyer: ublParty(root.AccountingCustomerParty),
    lines: arr(root[lineKey] as Node | Node[]).map((l) => ({
      id: txt(l.ID),
      name: txt(at(l, "Item", "Name")),
      description: txt(at(l, "Item", "Description")),
      quantity: num(l[qtyKey]),
      unitCode: attr(l[qtyKey], "unitCode"),
      unitPrice: num(at(l, "Price", "PriceAmount")),
      net: num(l.LineExtensionAmount),
      taxCategory: txt(at(l, "Item", "ClassifiedTaxCategory", "ID")),
      taxRate: num(at(l, "Item", "ClassifiedTaxCategory", "Percent")),
    })),
    taxes: arr(at(taxTotal, "TaxSubtotal") as Node | Node[]).map((s) => ({
      category: txt(at(s, "TaxCategory", "ID")),
      rate: num(at(s, "TaxCategory", "Percent")),
      base: num(s.TaxableAmount),
      tax: num(s.TaxAmount),
      exemptionReason: txt(at(s, "TaxCategory", "TaxExemptionReason")) || txt(at(s, "TaxCategory", "TaxExemptionReasonCode")),
    })),
    totals: {
      lineNet: num(at(totals, "LineExtensionAmount")),
      net: num(at(totals, "TaxExclusiveAmount")),
      tax: num(at(taxTotal, "TaxAmount")),
      gross: num(at(totals, "TaxInclusiveAmount")),
      prepaid: num(at(totals, "PrepaidAmount")),
      payable: num(at(totals, "PayableAmount")),
    },
    payment: {
      meansCode: txt(at(means, "PaymentMeansCode")),
      iban: txt(at(means, "PayeeFinancialAccount", "ID")).replace(/\s+/g, ""),
      bic: txt(at(means, "PayeeFinancialAccount", "FinancialInstitutionBranch", "ID")),
      accountName: txt(at(means, "PayeeFinancialAccount", "Name")),
      reference: txt(at(means, "PaymentID")),
      terms: arr(at(root, "PaymentTerms") as Node | Node[]).map((t) => txt(at(t, "Note"))).filter(Boolean).join("\n"),
    },
  };
}

// ── UN/CEFACT CII D16B (XRechnung CII, ZUGFeRD 2.x, Factur-X) ──

/** CII-Datum (Format 102: JJJJMMTT) → JJJJ-MM-TT */
const ciiDate = (v: unknown): string | null => {
  const s = txt(at(v, "DateTimeString")) || txt(v);
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(s);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : s.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null;
};

function ciiParty(p: unknown): EInvoiceParty {
  const regs = arr(at(p, "SpecifiedTaxRegistration") as Node | Node[]);
  const reg = (scheme: string) => txt(at(regs.find((r) => attr(r.ID, "schemeID").toUpperCase() === scheme), "ID"));
  const contact = arr(at(p, "DefinedTradeContact") as Node | Node[])[0];
  return {
    name: txt(at(p, "Name")),
    street: txt(at(p, "PostalTradeAddress", "LineOne")),
    additionalStreet: txt(at(p, "PostalTradeAddress", "LineTwo")),
    zip: txt(at(p, "PostalTradeAddress", "PostcodeCode")),
    city: txt(at(p, "PostalTradeAddress", "CityName")),
    countryCode: txt(at(p, "PostalTradeAddress", "CountryID")),
    vatId: reg("VA"),
    taxNumber: reg("FC"),
    contactName: txt(at(contact, "PersonName")) || txt(at(contact, "DepartmentName")),
    phone: txt(at(contact, "TelephoneUniversalCommunication", "CompleteNumber")),
    email: txt(at(contact, "EmailURIUniversalCommunication", "URIID")),
    endpoint: txt(at(p, "URIUniversalCommunication", "URIID")),
    legalId: txt(at(p, "ID")) || txt(at(p, "GlobalID")) || txt(at(p, "SpecifiedLegalOrganization", "ID")),
  };
}

/** Beträge können je Währung doppelt vorkommen (z. B. TaxTotalAmount in EUR und Steuerwährung). */
const amountIn = (v: unknown, currency: string) => {
  const list = arr(v as Node | Node[]);
  const hit = list.find((x) => !attr(x, "currencyID") || attr(x, "currencyID") === currency) ?? list[0];
  return num(hit);
};

function parseCii(doc: Node): EInvoice {
  const root = doc.CrossIndustryInvoice as Node;
  const exchanged = root.ExchangedDocument;
  const tx = root.SupplyChainTradeTransaction;
  const agreement = at(tx, "ApplicableHeaderTradeAgreement");
  const delivery = at(tx, "ApplicableHeaderTradeDelivery");
  const settlement = at(tx, "ApplicableHeaderTradeSettlement");
  const currency = txt(at(settlement, "InvoiceCurrencyCode")) || "EUR";
  const sum = at(settlement, "SpecifiedTradeSettlementHeaderMonetarySummation");
  const means = arr(at(settlement, "SpecifiedTradeSettlementPaymentMeans") as Node | Node[]).find((m) => at(m, "PayeePartyCreditorFinancialAccount")) ?? arr(at(settlement, "SpecifiedTradeSettlementPaymentMeans") as Node | Node[])[0];
  const terms = arr(at(settlement, "SpecifiedTradePaymentTerms") as Node | Node[]);
  const typeCode = txt(at(exchanged, "TypeCode")) || "380";
  const period = at(settlement, "BillingSpecifiedPeriod");
  return {
    syntax: "CII",
    customizationId: txt(at(root, "ExchangedDocumentContext", "GuidelineSpecifiedDocumentContextParameter", "ID")),
    typeCode,
    isCreditNote: typeCode === "381",
    number: txt(at(exchanged, "ID")),
    issueDate: ciiDate(at(exchanged, "IssueDateTime")),
    dueDate: terms.map((t) => ciiDate(at(t, "DueDateDateTime"))).find(Boolean) ?? null,
    serviceDateStart: ciiDate(at(period, "StartDateTime")) ?? ciiDate(at(delivery, "ActualDeliverySupplyChainEvent", "OccurrenceDateTime")),
    serviceDateEnd: ciiDate(at(period, "EndDateTime")),
    currency,
    buyerReference: txt(at(agreement, "BuyerReference")),
    orderReference: txt(at(agreement, "BuyerOrderReferencedDocument", "IssuerAssignedID")),
    precedingInvoice: txt(at(settlement, "InvoiceReferencedDocument", "IssuerAssignedID")),
    notes: arr(at(exchanged, "IncludedNote") as Node | Node[]).map((n) => txt(at(n, "Content"))).filter(Boolean),
    seller: ciiParty(at(agreement, "SellerTradeParty")),
    buyer: ciiParty(at(agreement, "BuyerTradeParty")),
    lines: arr(at(tx, "IncludedSupplyChainTradeLineItem") as Node | Node[]).map((l) => {
      const qty = at(l, "SpecifiedLineTradeDelivery", "BilledQuantity");
      const basis = num(at(l, "SpecifiedLineTradeAgreement", "NetPriceProductTradePrice", "BasisQuantity")) || 1;
      return {
        id: txt(at(l, "AssociatedDocumentLineDocument", "LineID")),
        name: txt(at(l, "SpecifiedTradeProduct", "Name")),
        description: txt(at(l, "SpecifiedTradeProduct", "Description")),
        quantity: num(qty),
        unitCode: attr(qty, "unitCode"),
        unitPrice: r2(num(at(l, "SpecifiedLineTradeAgreement", "NetPriceProductTradePrice", "ChargeAmount")) / basis),
        net: num(at(l, "SpecifiedLineTradeSettlement", "SpecifiedTradeSettlementLineMonetarySummation", "LineTotalAmount")),
        taxCategory: txt(at(l, "SpecifiedLineTradeSettlement", "ApplicableTradeTax", "CategoryCode")),
        taxRate: num(at(l, "SpecifiedLineTradeSettlement", "ApplicableTradeTax", "RateApplicablePercent")),
      };
    }),
    taxes: arr(at(settlement, "ApplicableTradeTax") as Node | Node[]).map((t) => ({
      category: txt(at(t, "CategoryCode")),
      rate: num(at(t, "RateApplicablePercent")),
      base: num(at(t, "BasisAmount")),
      tax: num(at(t, "CalculatedAmount")),
      exemptionReason: txt(at(t, "ExemptionReason")) || txt(at(t, "ExemptionReasonCode")),
    })),
    totals: {
      lineNet: num(at(sum, "LineTotalAmount")),
      net: num(at(sum, "TaxBasisTotalAmount")),
      tax: amountIn(at(sum, "TaxTotalAmount"), currency),
      gross: num(at(sum, "GrandTotalAmount")),
      prepaid: num(at(sum, "TotalPrepaidAmount")),
      payable: num(at(sum, "DuePayableAmount")),
    },
    payment: {
      meansCode: txt(at(means, "TypeCode")),
      iban: (txt(at(means, "PayeePartyCreditorFinancialAccount", "IBANID")) || txt(at(means, "PayeePartyCreditorFinancialAccount", "ProprietaryID"))).replace(/\s+/g, ""),
      bic: txt(at(means, "PayeeSpecifiedCreditorFinancialInstitution", "BICID")),
      accountName: txt(at(means, "PayeePartyCreditorFinancialAccount", "AccountName")),
      reference: txt(at(settlement, "PaymentReference")),
      terms: terms.map((t) => txt(at(t, "Description"))).filter(Boolean).join("\n"),
    },
  };
}

// ── Plausibilität ────────────────────────────────────────────

export type EInvoiceConsistency = { ok: boolean; problems: string[] };

/** Rechnet die Summen der XML nach (EN 16931 BR-CO-10/13/14/15). Grundlage für das „verifiziert“-Badge. */
export function checkEInvoiceTotals(e: EInvoice): EInvoiceConsistency {
  const problems: string[] = [];
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.011;
  const lineSum = r2(e.lines.reduce((s, l) => s + l.net, 0));
  if (e.lines.length && !near(lineSum, e.totals.lineNet)) problems.push(`Summe der Positionen ${lineSum.toFixed(2)} ≠ Positionssumme ${e.totals.lineNet.toFixed(2)}`);
  const taxSum = r2(e.taxes.reduce((s, t) => s + t.tax, 0));
  if (e.taxes.length && !near(taxSum, e.totals.tax)) problems.push(`Summe der Steuerbeträge ${taxSum.toFixed(2)} ≠ Steuer gesamt ${e.totals.tax.toFixed(2)}`);
  if (!near(r2(e.totals.net + e.totals.tax), e.totals.gross)) problems.push(`Netto + Steuer ≠ Brutto (${e.totals.net.toFixed(2)} + ${e.totals.tax.toFixed(2)} ≠ ${e.totals.gross.toFixed(2)})`);
  if (!near(r2(e.totals.gross - e.totals.prepaid), e.totals.payable)) problems.push(`Brutto − Anzahlung ≠ Zahlbetrag`);
  if (!e.number) problems.push("Rechnungsnummer fehlt");
  if (!e.issueDate) problems.push("Rechnungsdatum fehlt");
  return { ok: problems.length === 0, problems };
}

/** Lesbarer Formatname, z. B. für Badges. */
export const einvoiceLabel = (syntax: EInvoiceSyntax, embedded: boolean) =>
  embedded ? "ZUGFeRD / Factur-X" : syntax === "UBL" ? "XRechnung (UBL)" : "XRechnung (CII)";
