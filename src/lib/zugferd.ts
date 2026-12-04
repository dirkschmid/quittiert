import { create } from "xmlbuilder2";
import type { XMLBuilder } from "xmlbuilder2/lib/interfaces";
import { calculate, xmlAmount, xmlQuantity } from "./calc";
import { resolveBuyerReference, sellerIdentifier, taxExemption, type XRechnungInput, type XRechnungParty } from "./xrechnung";

/**
 * ZUGFeRD 2.3 / Factur-X 1.0, Profil EN 16931 (COMFORT): die Rechnung als UN/CEFACT Cross Industry Invoice (CII D16B),
 * eingebettet als `factur-x.xml` in die PDF/A-3 (siehe zugferd-pdf.ts). Gleiche Eingabe und gleiche Beträge wie die
 * XRechnung (UBL), damit PDF, XRechnung und ZUGFeRD nie auseinanderlaufen.
 *
 * Elementreihenfolge folgt den xsd:sequence-Definitionen der CII-Schemata (CrossIndustryInvoice_100p..., D16B).
 */

/** BT-24 für das Profil EN 16931 */
export const FACTURX_EN16931_GUIDELINE = "urn:cen.eu:en16931:2017";
/** Dateiname der eingebetteten Rechnung (ZUGFeRD ab 2.1 und Factur-X) */
export const FACTURX_FILE_NAME = "factur-x.xml";
/** fx:ConformanceLevel in den XMP-Metadaten */
export const FACTURX_CONFORMANCE = "EN 16931";

const NS = {
  rsm: "urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100",
  ram: "urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100",
  qdt: "urn:un:unece:uncefact:data:standard:QualifiedDataType:100",
  udt: "urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100",
} as const;

/** JJJJ-MM-TT → JJJJMMTT (Format 102) */
const d102 = (iso: string) => iso.slice(0, 10).replaceAll("-", "");

export function generateFacturX(input: XRechnungInput): string {
  const currency = input.currency ?? "EUR";
  const calc = calculate(input.items, { smallBusiness: input.seller.isSmallBusiness });

  const doc = create({ version: "1.0", encoding: "UTF-8" });
  const root = doc.ele(NS.rsm, "rsm:CrossIndustryInvoice");
  for (const p of ["ram", "qdt", "udt"] as const) root.att("http://www.w3.org/2000/xmlns/", `xmlns:${p}`, NS[p]);

  // ── Kontext und Kopf ──
  const ctx = rsm(root, "ExchangedDocumentContext");
  txt(ram(ram(ctx, "GuidelineSpecifiedDocumentContextParameter"), "ID"), FACTURX_EN16931_GUIDELINE); // BT-24

  const head = rsm(root, "ExchangedDocument");
  txt(ram(head, "ID"), input.number); // BT-1
  txt(ram(head, "TypeCode"), input.typeCode ?? "380"); // BT-3
  date(ram(head, "IssueDateTime"), input.issueDate); // BT-2
  if (input.note) txt(ram(ram(head, "IncludedNote"), "Content"), input.note); // BT-22

  const tx = rsm(root, "SupplyChainTradeTransaction");

  // ── BG-25 Positionen (in CII vor den Kopfdaten des Handelsgeschäfts) ──
  input.items.forEach((it, i) => {
    const line = calc.lines[i];
    const li = ram(tx, "IncludedSupplyChainTradeLineItem");
    txt(ram(ram(li, "AssociatedDocumentLineDocument"), "LineID"), String(i + 1)); // BT-126
    const product = ram(li, "SpecifiedTradeProduct");
    if (it.articleNumber) txt(ram(product, "SellerAssignedID"), it.articleNumber); // BT-155
    txt(ram(product, "Name"), it.title); // BT-153
    if (it.description) txt(ram(product, "Description"), it.description); // BT-154
    // BT-146: Nettopreis je Einheit vor dem Positionsrabatt, der Rabatt steht als Abschlag an der Position (BG-27)
    txt(ram(ram(ram(li, "SpecifiedLineTradeAgreement"), "NetPriceProductTradePrice"), "ChargeAmount"), xmlQuantity(it.unitPrice));
    txt(ram(ram(li, "SpecifiedLineTradeDelivery"), "BilledQuantity"), xmlQuantity(it.quantity)).att("unitCode", it.unitCode); // BT-129/130
    const settle = ram(li, "SpecifiedLineTradeSettlement");
    const tax = ram(settle, "ApplicableTradeTax");
    txt(ram(tax, "TypeCode"), "VAT");
    txt(ram(tax, "CategoryCode"), line.taxCategory); // BT-151
    txt(ram(tax, "RateApplicablePercent"), xmlQuantity(line.taxRate)); // BT-152
    if (line.discount !== 0) {
      const ac = ram(settle, "SpecifiedTradeAllowanceCharge"); // BG-27
      txt(udt(ram(ac, "ChargeIndicator"), "Indicator"), "false");
      txt(ram(ac, "CalculationPercent"), xmlQuantity(it.discountPercent)); // BT-138
      txt(ram(ac, "BasisAmount"), xmlAmount(line.gross)); // BT-137
      txt(ram(ac, "ActualAmount"), xmlAmount(line.discount)); // BT-136
      txt(ram(ac, "ReasonCode"), "95"); // BT-140
      txt(ram(ac, "Reason"), "Rabatt"); // BT-139
    }
    txt(ram(ram(settle, "SpecifiedTradeSettlementLineMonetarySummation"), "LineTotalAmount"), xmlAmount(line.net)); // BT-131
  });

  // ── Vereinbarung: Käuferreferenz, Verkäufer, Käufer, Referenzen ──
  const s = input.seller;
  const b = input.buyer;
  const agreement = ram(tx, "ApplicableHeaderTradeAgreement");
  txt(ram(agreement, "BuyerReference"), resolveBuyerReference(input)); // BT-10

  const seller = ram(agreement, "SellerTradeParty"); // BG-4
  const sellerId = sellerIdentifier(s);
  if (sellerId) txt(ram(seller, "ID"), sellerId); // BT-29 (BR-CO-26)
  txt(ram(seller, "Name"), s.name); // BT-27
  const legalInfo = [s.legalForm, s.registerCourt, s.registerNumber].filter(Boolean).join(", ");
  if (legalInfo) txt(ram(seller, "Description"), legalInfo); // BT-33
  if (s.registerNumber) txt(ram(ram(seller, "SpecifiedLegalOrganization"), "ID"), s.registerNumber); // BT-30
  const sc = ram(seller, "DefinedTradeContact"); // BG-6
  txt(ram(sc, "PersonName"), s.contactName || s.name); // BT-41
  if (s.phone) txt(ram(ram(sc, "TelephoneUniversalCommunication"), "CompleteNumber"), s.phone); // BT-42
  if (s.email) txt(ram(ram(sc, "EmailURIUniversalCommunication"), "URIID"), s.email); // BT-43
  address(seller, s); // BG-5
  if (s.email) txt(ram(ram(seller, "URIUniversalCommunication"), "URIID"), s.email).att("schemeID", "EM"); // BT-34
  if (s.vatId) taxRegistration(seller, s.vatId, "VA"); // BT-31
  if (s.taxNumber) taxRegistration(seller, s.taxNumber, "FC"); // BT-32

  const buyer = ram(agreement, "BuyerTradeParty"); // BG-7
  if (b.customerNumber) txt(ram(buyer, "ID"), b.customerNumber); // BT-46
  txt(ram(buyer, "Name"), b.name); // BT-44
  if (b.contact || b.email) {
    const bc = ram(buyer, "DefinedTradeContact"); // BG-9
    if (b.contact) txt(ram(bc, "PersonName"), b.contact.replace(/^z\.\s?Hd\.\s*/i, "")); // BT-56
    if (b.email) txt(ram(ram(bc, "EmailURIUniversalCommunication"), "URIID"), b.email); // BT-58
  }
  address(buyer, b); // BG-8
  if (b.leitwegId) txt(ram(ram(buyer, "URIUniversalCommunication"), "URIID"), b.leitwegId).att("schemeID", "0204"); // BT-49
  else if (b.email) txt(ram(ram(buyer, "URIUniversalCommunication"), "URIID"), b.email).att("schemeID", "EM");
  if (b.vatId) taxRegistration(buyer, b.vatId, "VA"); // BT-48

  if (input.salesOrderReference) txt(ram(ram(agreement, "SellerOrderReferencedDocument"), "IssuerAssignedID"), input.salesOrderReference); // BT-14
  if (input.purchaseOrderReference) txt(ram(ram(agreement, "BuyerOrderReferencedDocument"), "IssuerAssignedID"), input.purchaseOrderReference); // BT-13
  if (input.contractReference) txt(ram(ram(agreement, "ContractReferencedDocument"), "IssuerAssignedID"), input.contractReference); // BT-12

  // ── Lieferung: Leistungsdatum (BT-72); bei einem Leistungszeitraum (BG-14, unten) dessen Ende. Nie leer lassen,
  // ein leeres Element meldet der Validator als Warnung (PEPPOL-EN16931-R008) ──
  const delivery = ram(tx, "ApplicableHeaderTradeDelivery");
  const hasPeriod = !!(input.serviceDateStart && input.serviceDateEnd && input.serviceDateEnd !== input.serviceDateStart);
  // Ohne Angabe gilt das Rechnungsdatum als Leistungsdatum
  const deliveryDate = (hasPeriod ? input.serviceDateEnd : input.serviceDateStart) || input.issueDate;
  date(ram(ram(delivery, "ActualDeliverySupplyChainEvent"), "OccurrenceDateTime"), deliveryDate);

  // ── Abrechnung ──
  const settlement = ram(tx, "ApplicableHeaderTradeSettlement");
  txt(ram(settlement, "PaymentReference"), input.paymentReference || input.number); // BT-83
  txt(ram(settlement, "InvoiceCurrencyCode"), currency); // BT-5
  const pm = ram(settlement, "SpecifiedTradeSettlementPaymentMeans"); // BG-16
  txt(ram(pm, "TypeCode"), input.paymentMeansCode || "58"); // BT-81
  if (s.iban) {
    const acc = ram(pm, "PayeePartyCreditorFinancialAccount");
    txt(ram(acc, "IBANID"), s.iban.replace(/\s+/g, "")); // BT-84
    if (s.accountHolder || s.name) txt(ram(acc, "AccountName"), s.accountHolder || s.name); // BT-85
    if (s.bic) txt(ram(ram(pm, "PayeeSpecifiedCreditorFinancialInstitution"), "BICID"), s.bic); // BT-86
  }
  for (const t of calc.taxes) {
    const tax = ram(settlement, "ApplicableTradeTax"); // BG-23
    txt(ram(tax, "CalculatedAmount"), xmlAmount(t.tax)); // BT-117
    txt(ram(tax, "TypeCode"), "VAT");
    const ex = taxExemption(t.category, input);
    if (ex.text) txt(ram(tax, "ExemptionReason"), ex.text); // BT-120
    txt(ram(tax, "BasisAmount"), xmlAmount(t.base)); // BT-116
    txt(ram(tax, "CategoryCode"), t.category); // BT-118
    if (ex.code) txt(ram(tax, "ExemptionReasonCode"), ex.code); // BT-121
    txt(ram(tax, "RateApplicablePercent"), xmlQuantity(t.rate)); // BT-119
  }
  if (hasPeriod) {
    const p = ram(settlement, "BillingSpecifiedPeriod"); // BG-14
    date(ram(p, "StartDateTime"), input.serviceDateStart!);
    date(ram(p, "EndDateTime"), input.serviceDateEnd!);
  }
  if (input.paymentTermsText || input.dueDate) {
    const terms = ram(settlement, "SpecifiedTradePaymentTerms");
    if (input.paymentTermsText) txt(ram(terms, "Description"), input.paymentTermsText); // BT-20
    if (input.dueDate) date(ram(terms, "DueDateDateTime"), input.dueDate); // BT-9
  }
  const sum = ram(settlement, "SpecifiedTradeSettlementHeaderMonetarySummation"); // BG-22
  txt(ram(sum, "LineTotalAmount"), xmlAmount(calc.net)); // BT-106
  txt(ram(sum, "TaxBasisTotalAmount"), xmlAmount(calc.net)); // BT-109
  txt(ram(sum, "TaxTotalAmount"), xmlAmount(calc.tax)).att("currencyID", currency); // BT-110
  txt(ram(sum, "GrandTotalAmount"), xmlAmount(calc.gross)); // BT-112
  txt(ram(sum, "DuePayableAmount"), xmlAmount(calc.gross)); // BT-115
  if (input.precedingInvoice) {
    const ref = ram(settlement, "InvoiceReferencedDocument"); // BG-3
    txt(ram(ref, "IssuerAssignedID"), input.precedingInvoice.number); // BT-25
    txt(qdt(ram(ref, "FormattedIssueDateTime"), "DateTimeString"), d102(input.precedingInvoice.issueDate)).att("format", "102"); // BT-26
  }

  return doc.end({ prettyPrint: true, indent: "  " });
}

/* ── Hilfsfunktionen ─────────────────────────────────────────── */

const rsm = (parent: XMLBuilder, name: string) => parent.ele(NS.rsm, `rsm:${name}`);
const ram = (parent: XMLBuilder, name: string) => parent.ele(NS.ram, `ram:${name}`);
const udt = (parent: XMLBuilder, name: string) => parent.ele(NS.udt, `udt:${name}`);
const qdt = (parent: XMLBuilder, name: string) => parent.ele(NS.qdt, `qdt:${name}`);
const txt = (el: XMLBuilder, value: string) => el.txt(value);
const date = (parent: XMLBuilder, iso: string) => txt(udt(parent, "DateTimeString"), d102(iso)).att("format", "102");

function address(party: XMLBuilder, p: XRechnungParty) {
  const a = ram(party, "PostalTradeAddress");
  if (p.zip) txt(ram(a, "PostcodeCode"), p.zip); // BT-38 / BT-53
  if (p.street) txt(ram(a, "LineOne"), p.street); // BT-35 / BT-50
  if (p.city) txt(ram(a, "CityName"), p.city); // BT-37 / BT-52
  txt(ram(a, "CountryID"), (p.countryCode || "DE").toUpperCase()); // BT-40 / BT-55
}

function taxRegistration(party: XMLBuilder, id: string, scheme: "VA" | "FC") {
  txt(ram(ram(party, "SpecifiedTaxRegistration"), "ID"), id.replace(/\s+/g, "")).att("schemeID", scheme);
}
