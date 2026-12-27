import { UNIT_CODES } from "./units";

/**
 * Sprache von Angeboten und Rechnungen (PDF, Vorschau, E-Mail-Text). Die App selbst bleibt deutsch.
 * Englisch nutzt englische Zahlen- und Datumsformate (1,190.00 € · 13/11/2026), Deutsch die gewohnten.
 */
export type DocLang = "DE" | "EN";
export const DOC_LANGUAGES: { value: DocLang; label: string }[] = [
  { value: "DE", label: "Deutsch" },
  { value: "EN", label: "Englisch" },
];
export const asLang = (v: unknown): DocLang => (v === "EN" ? "EN" : "DE");

const de = {
  invoice: "Rechnung",
  quote: "Angebot",
  cancellation: "Stornorechnung",
  draft: "Entwurf",
  no: "Nr.",
  invoiceNo: "Rechnungsnr.",
  quoteNo: "Angebotsnr.",
  cancellationNo: "Storno-Nr.",
  date: "Datum",
  invoiceDate: "Rechnungsdatum",
  quoteDate: "Angebotsdatum",
  forInvoice: "Zu Rechnung",
  customerNo: "Kundennr.",
  yourCustomerNo: "Ihre Kundennummer",
  serviceDate: "Leistungsdatum",
  deliveryDate: "Lieferdatum",
  serviceDateIsInvoiceDate: "= Rechnungsdatum",
  yourOrder: "Ihre Bestellung",
  leitwegId: "Leitweg-ID",
  reference: "Referenz",
  dueDate: "Fällig am",
  validUntil: "Gültig bis",
  contact: "Ansprechpartner",
  yourContact: "Ihr Ansprechpartner",
  recipient: "Empfänger",
  giroHint: "Mit der Banking-App scannen: Betrag und Verwendungszweck sind schon eingetragen.",
  // Tabelle
  pos: "Pos.",
  articleNo: "Art.-Nr.",
  description: "Beschreibung",
  quantity: "Menge",
  unit: "Einheit",
  unitPrice: "Einzelpreis",
  discount: "Rabatt",
  vat: "USt.",
  total: "Gesamt",
  // Summen
  subtotal: "Zwischensumme",
  lessDiscount: "abzüglich Rabatt",
  netTotal: "Summe netto",
  plusVat: (rate: string, base: string) => `zzgl. USt. ${rate} auf ${base}`,
  invoiceTotal: "Rechnungsbetrag",
  quoteTotal: "Angebotssumme",
  cancellationTotal: "Stornobetrag",
  estimates: (net: boolean) => `zzgl. Richtwerte (unverbindlich${net ? ", netto" : ""})`,
  estimate: "Richtwert",
  // Hinweise
  smallBusiness: "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.",
  reverseCharge: "Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge gemäß § 13b UStG).",
  taxFree: "Steuerfreie Leistung.",
  costNotes: "Hinweise zu den Kosten",
  conditions: "Konditionen",
  notIncluded: "Nicht enthalten",
  paymentPlan: "Zahlungsplan",
  // Brief
  salutation: "Sehr geehrte Damen und Herren,",
  dear: (gender: "f" | "m", title: string, last: string) => (gender === "f" ? `Sehr geehrte Frau ${title}${last},` : `Sehr geehrter Herr ${title}${last},`),
  regards: "Mit freundlichen Grüßen",
  regardsInformal: "Viele Grüße",
  page: (n: number, total: number) => `Seite ${n} von ${total}`,
  bank: "Bankverbindung",
  taxOffice: "Finanzamt",
  taxNo: "St.-Nr.",
  vatId: "USt-IdNr.",
  holder: "Inhaber",
  manager: "Geschäftsführung",
  phone: "Tel.",
  // Leistungsangebot (mehrteilige Angebote)
  overview: "Übersicht",
  costOverview: "Kostenübersicht",
  remarks: "Anmerkungen zum Angebot",
  position: "Position",
  billing: "Rechnung",
  amount: "Betrag",
  additional: "Zusätzlich",
  grandTotal: "Gesamt",
  result: "Ergebnis",
  hourlyContingent: "Stundenkontingent",
  dayRate: "Tagessatz",
  flatRate: "Pauschale",
  sum: "Summe",
  from: "bis",
  plusEstimate: "zzgl. Richtwert",
  moreServices: "Weitere Leistungen",
  sectionSum: "Summe",
  sectionEstimate: "Richtwert",
  estimateTag: "Richtwert",
  estimateUnbinding: "Richtwert, unverbindlich",
  option: "Option",
  perMonth: "pro Monat",
  perYear: "pro Jahr",
  recurringCosts: "Laufende Kosten",
  optionsTitle: "Optionen",
  estimateTotal: "Summe der Richtwerte",
  optionalPrefix: "optional",
  billingLabel: "Abrechnung",
  months: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"] as string[],
  days: (n: number): string => (n === 1 ? "Tag" : "Tage"),
};

export type DocTexts = typeof de;

const en: DocTexts = {
  invoice: "Invoice",
  quote: "Quote",
  cancellation: "Credit Note",
  draft: "Draft",
  no: "No.",
  invoiceNo: "Invoice No.",
  quoteNo: "Quote No.",
  cancellationNo: "Credit Note No.",
  date: "Date",
  invoiceDate: "Invoice Date",
  quoteDate: "Date",
  forInvoice: "For Invoice",
  customerNo: "Customer No.",
  yourCustomerNo: "Customer No.",
  serviceDate: "Date of Supply",
  deliveryDate: "Date of Supply",
  serviceDateIsInvoiceDate: "= Invoice Date",
  yourOrder: "Your Order",
  leitwegId: "Buyer Reference",
  reference: "Reference",
  dueDate: "Due Date",
  validUntil: "Valid Until",
  contact: "Contact",
  yourContact: "Your Contact",
  recipient: "Bill To",
  giroHint: "Scan with your banking app: amount and reference are filled in.",
  pos: "No.",
  articleNo: "Item No.",
  description: "Description",
  quantity: "Quantity",
  unit: "Unit",
  unitPrice: "Unit Price",
  discount: "Discount",
  vat: "VAT",
  total: "Total",
  subtotal: "Subtotal",
  lessDiscount: "Less discount",
  netTotal: "Net total",
  plusVat: (rate: string, base: string) => `plus VAT ${rate} on ${base}`,
  invoiceTotal: "Total Amount",
  quoteTotal: "Quote Total",
  cancellationTotal: "Credit Total",
  estimates: (net: boolean) => `plus estimates (non-binding${net ? ", net" : ""})`,
  estimate: "Estimate",
  smallBusiness: "No VAT is charged according to § 19 UStG (small business regulation).",
  reverseCharge: "Reverse Charge – VAT payable by the recipient (Art. 196 Council Directive 2006/112/EC).",
  taxFree: "VAT exempt supply.",
  costNotes: "Notes on Costs",
  conditions: "Terms",
  notIncluded: "Not Included",
  paymentPlan: "Payment Schedule",
  salutation: "Dear Sir or Madam,",
  dear: (gender: "f" | "m", title: string, last: string) => (gender === "f" ? `Dear Ms ${title}${last},` : `Dear Mr ${title}${last},`),
  regards: "Kind regards",
  regardsInformal: "Best regards",
  page: (n: number, total: number) => `Page ${n} of ${total}`,
  bank: "Bank Details",
  taxOffice: "Tax Office",
  taxNo: "Tax No.",
  vatId: "VAT ID",
  holder: "Account Holder",
  manager: "Managing Director",
  phone: "Phone",
  overview: "Overview",
  costOverview: "Cost Overview",
  remarks: "Notes on This Quote",
  position: "Item",
  billing: "Invoiced",
  amount: "Amount",
  additional: "Additional",
  grandTotal: "Total",
  result: "Outcome",
  hourlyContingent: "Hourly contingent",
  dayRate: "Day rate",
  flatRate: "Flat fee",
  sum: "Total",
  from: "to",
  plusEstimate: "plus estimate",
  moreServices: "Further Services",
  sectionSum: "Total",
  sectionEstimate: "Estimate",
  estimateTag: "Estimate",
  estimateUnbinding: "Estimate, non-binding",
  option: "Option",
  perMonth: "per month",
  perYear: "per year",
  recurringCosts: "Recurring costs",
  optionsTitle: "Options",
  estimateTotal: "Total of estimates",
  optionalPrefix: "optional",
  billingLabel: "Invoicing",
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  days: (n: number) => (n === 1 ? "day" : "days"),
};

const deInformal: DocTexts = { ...de, yourCustomerNo: "Deine Kundennummer", yourOrder: "Deine Bestellung", yourContact: "Dein Ansprechpartner" };
/** Feste Beschriftungen; `informal` = per Du (nur Deutsch kennt den Unterschied) */
export const docTexts = (lang: DocLang, informal = false): DocTexts => (lang === "EN" ? en : informal ? deInformal : de);

const locale = (lang: DocLang) => (lang === "EN" ? "en-GB" : "de-DE");

/** Betrag mit zwei Nachkommastellen und Euro-Zeichen: „1.190,00 €“ bzw. „€1,190.00“ */
export const docMoney = (lang: DocLang, v: number) => new Intl.NumberFormat(locale(lang), { style: "currency", currency: "EUR" }).format(v);
/** „EUR 1.190,00“ bzw. „EUR 1,190.00“ (Leistungsangebot) */
export const docEur = (lang: DocLang, v: number) => `EUR ${v.toLocaleString(locale(lang), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const docNumber = (lang: DocLang, v: number, maxFraction = 3) => v.toLocaleString(locale(lang), { maximumFractionDigits: maxFraction });
export const docPercent = (lang: DocLang, v: number) => `${docNumber(lang, v, 2)} %`;

/** Datum aus „YYYY-MM-DD“: „13.11.2026“ bzw. „13/11/2026“ */
export function docDate(lang: DocLang, iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return "";
  return lang === "EN" ? `${d}/${m}/${y}` : `${d}.${m}.${y}`;
}

/** Einheit kurz: „Std.“ bzw. „hrs“ */
const EN_UNITS: Record<string, string> = { C62: "pcs", HUR: "hrs", DAY: "days", MON: "months", ANN: "years", LS: "flat", KGM: "kg", MTR: "m", MTK: "m²", LTR: "l", KMT: "km" };
export const docUnit = (lang: DocLang, code: string) => (lang === "EN" ? (EN_UNITS[code] ?? code) : (UNIT_CODES[code as keyof typeof UNIT_CODES]?.label ?? code));

/** Eingebaute Standardtexte für englische Dokumente, solange die Vorlage keine eigene englische Fassung hat (Ich-Form) */
export const EN_DEFAULT_TEXTS = {
  quoteIntro: "I am pleased to submit the following quote:",
  quoteClosing: "I look forward to hearing from you and to working together.",
  invoiceIntro: "Thank you for your order. I am invoicing the following services:",
  invoiceClosing: "Please transfer the invoice amount, quoting the invoice number, to the account below by the due date.",
};

/** Dasselbe in der Wir-Form, für Firmen mit Rechtsform wie GmbH oder GbR */
export const EN_DEFAULT_TEXTS_WE: typeof EN_DEFAULT_TEXTS = {
  quoteIntro: "We are pleased to submit the following quote:",
  quoteClosing: "We look forward to hearing from you and to working together.",
  invoiceIntro: "Thank you for your order. We are invoicing the following services:",
  invoiceClosing: "Please transfer the invoice amount, quoting the invoice number, to the account below by the due date.",
};

export const enDefaultTexts = (firstPerson: boolean) => (firstPerson ? EN_DEFAULT_TEXTS : EN_DEFAULT_TEXTS_WE);
