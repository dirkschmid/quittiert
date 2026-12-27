import type { CompanySettingsData } from "@/features/settings/queries";
import type { RenderInput } from "@/features/templates/render-model";
import { parseDecimal, type TaxCategory } from "@/lib/calc";
import { toDateInput } from "@/lib/dates";
import type { XRechnungInput } from "@/lib/xrechnung";
import { parseStructure } from "./structure";
import { asAddressForm } from "@/lib/address-form";
import { asLang } from "@/lib/doc-i18n";
import type { DocumentDraft, DocumentKind, DocumentStatusValue, DocumentType, DraftItem } from "./types";

/** Minimale Form eines Document-Datensatzes inkl. Positionen (Prisma-unabhängig, Decimal → number). */
export type DocumentRow = {
  id: string;
  type: string;
  status: DocumentStatusValue;
  number: string | null;
  issueDate: Date;
  serviceDateStart: Date | null;
  serviceDateEnd: Date | null;
  dueDate: Date | null;
  validUntil: Date | null;
  subject: string | null;
  introText: string | null;
  closingText: string | null;
  customerId: string | null;
  projectId?: string | null;
  buyerName: string | null;
  buyerContact: string | null;
  buyerStreet: string | null;
  buyerZip: string | null;
  buyerCity: string | null;
  buyerCountryCode: string | null;
  buyerVatId: string | null;
  buyerEmail: string | null;
  buyerCustomerNumber: string | null;
  templateId: string | null;
  leitwegId: string | null;
  buyerReference: string | null;
  purchaseOrderReference: string | null;
  salesOrderReference: string | null;
  contractReference: string | null;
  paymentTermsText: string | null;
  paymentMeansCode: string;
  paymentReference: string | null;
  taxExemptionReason: string | null;
  sellerIban: string | null;
  sellerBic: string | null;
  sellerAccountName: string | null;
  structure?: string | null;
  language?: string | null;
  addressForm?: string | null;
  items: {
    articleNumber: string | null;
    title: string;
    description: string | null;
    quantity: { toString(): string };
    unitCode: string;
    unitPrice: { toString(): string };
    discountPercent: { toString(): string };
    taxRate: { toString(): string };
    taxCategory: string;
    section?: string | null;
    estimate?: boolean;
    quantityMax?: { toString(): string } | null;
    receiptId?: string | null;
  }[];
};

/** Zahl → Eingabestring im deutschen Format ("1234,5"). */
const toInput = (v: { toString(): string }, maxFraction = 4, minFraction = 0) => {
  const n = Number(v.toString());
  if (!n) return "";
  return n.toLocaleString("de-DE", { minimumFractionDigits: minFraction, maximumFractionDigits: maxFraction });
};

export function rowToDraft(d: DocumentRow): DocumentDraft {
  return {
    type: (d.type === "QUOTE" ? "QUOTE" : "INVOICE") as DocumentKind,
    customerId: d.customerId,
    projectId: d.projectId ?? null,
    buyer: {
      name: d.buyerName ?? "",
      contact: d.buyerContact ?? "",
      street: d.buyerStreet ?? "",
      zip: d.buyerZip ?? "",
      city: d.buyerCity ?? "",
      countryCode: d.buyerCountryCode ?? "DE",
      vatId: d.buyerVatId ?? "",
      email: d.buyerEmail ?? "",
      customerNumber: d.buyerCustomerNumber ?? "",
    },
    templateId: d.templateId,
    issueDate: toDateInput(d.issueDate),
    serviceDateStart: toDateInput(d.serviceDateStart),
    serviceDateEnd: toDateInput(d.serviceDateEnd),
    dueDate: toDateInput(d.dueDate),
    validUntil: toDateInput(d.validUntil),
    subject: d.subject ?? "",
    introText: d.introText ?? "",
    closingText: d.closingText ?? "",
    items: d.items.map((it, i) => ({
      key: `i${i}-${Math.random().toString(36).slice(2, 7)}`,
      articleNumber: it.articleNumber ?? "",
      title: it.title,
      description: it.description ?? "",
      quantity: toInput(it.quantity).replace(/\./g, "") || "0",
      unitCode: it.unitCode,
      unitPrice: toInput(it.unitPrice, 4, 2) || "0,00",
      discountPercent: toInput(it.discountPercent, 2),
      taxRate: String(Number(it.taxRate.toString())) as DraftItem["taxRate"],
      taxCategory: it.taxCategory as TaxCategory,
      section: it.section ?? "",
      estimate: !!it.estimate,
      quantityMax: it.quantityMax ? toInput(it.quantityMax).replace(/\./g, "") : "",
      ...(it.receiptId && { receiptId: it.receiptId }),
    })),
    leitwegId: d.leitwegId ?? "",
    buyerReference: d.buyerReference ?? "",
    purchaseOrderReference: d.purchaseOrderReference ?? "",
    salesOrderReference: d.salesOrderReference ?? "",
    contractReference: d.contractReference ?? "",
    paymentTermsText: d.paymentTermsText ?? "",
    paymentMeansCode: d.paymentMeansCode,
    paymentReference: d.paymentReference ?? "",
    taxExemptionReason: d.taxExemptionReason ?? "",
    structure: parseStructure(d.structure),
    language: asLang(d.language),
    addressForm: asAddressForm(d.addressForm),
  };
}

export const draftItemsToCalc = (items: DraftItem[]) =>
  items.map((it) => ({
    articleNumber: it.articleNumber,
    title: it.title,
    description: it.description,
    quantity: parseDecimal(it.quantity),
    unitCode: it.unitCode,
    unitPrice: parseDecimal(it.unitPrice),
    discountPercent: parseDecimal(it.discountPercent),
    taxRate: parseDecimal(it.taxRate),
    taxCategory: (parseDecimal(it.taxRate) > 0 ? "S" : it.taxCategory === "S" ? "E" : it.taxCategory) as TaxCategory,
    // ?? für gespeicherte Entwürfe von vor der Gliederung (Abo-Vorlagen)
    section: (it.section ?? "").trim(),
    estimate: !!it.estimate,
    quantityMax: (it.quantityMax ?? "").trim() ? parseDecimal(it.quantityMax) : null,
    receiptId: it.receiptId || null,
  }));

/** Leere Texte im Entwurf bedeuten „Text aus der Vorlage verwenden“. */
export type DocumentReference = { number: string; issueDate: string } | null;

/** Dokumentart + Bezug (Storno → Originalrechnung) für Render-Modell und XRechnung. */
export function documentExtra(doc: {
  type: DocumentType;
  source: { number: string | null; issueDate: string } | null;
  finalizedAt?: string | null;
  smallBusiness?: boolean;
}) {
  return {
    type: doc.type,
    // Festgeschrieben: Steuerstatus zum Zeitpunkt der Ausstellung – nicht die heutige Einstellung
    smallBusiness: doc.finalizedAt ? !!doc.smallBusiness : undefined,
    reference: doc.type === "CANCELLATION" && doc.source?.number ? { number: doc.source.number, issueDate: doc.source.issueDate } : null,
  };
}

type DocumentExtra = { type?: DocumentType; reference?: DocumentReference; smallBusiness?: boolean };

export function draftToRenderInput(d: DocumentDraft, number: string | null, extra: DocumentExtra = {}): RenderInput {
  return {
    kind: extra.type ?? d.type,
    smallBusiness: extra.smallBusiness,
    reference: extra.reference ?? null,
    number,
    isDraft: number === null,
    issueDate: d.issueDate,
    serviceDateStart: d.serviceDateStart,
    serviceDateEnd: d.serviceDateEnd,
    dueDate: d.dueDate,
    validUntil: d.validUntil,
    buyer: d.buyer,
    items: draftItemsToCalc(d.items),
    introText: d.introText.trim() ? d.introText : null,
    closingText: d.closingText.trim() ? d.closingText : null,
    leitwegId: d.leitwegId,
    purchaseOrderReference: d.purchaseOrderReference,
    taxExemptionReason: d.taxExemptionReason,
    structure: d.structure,
    subject: d.subject,
    language: d.language,
    addressForm: d.addressForm,
  };
}

/** Rechnung → XRechnung-Eingabe. Bankdaten bevorzugt aus dem Snapshot der Festschreibung. */
export function draftToXRechnungInput(
  d: DocumentDraft,
  number: string | null,
  c: CompanySettingsData | null,
  snapshot?: { sellerIban: string | null; sellerBic: string | null; sellerAccountName: string | null },
  extra: DocumentExtra = {},
): XRechnungInput {
  const correction = extra.type === "CANCELLATION";
  return {
    typeCode: correction ? "384" : "380",
    precedingInvoice: correction ? (extra.reference ?? null) : null,
    number: number ?? "ENTWURF",
    issueDate: d.issueDate,
    dueDate: d.dueDate || null,
    serviceDateStart: d.serviceDateStart || null,
    serviceDateEnd: d.serviceDateEnd || null,
    buyerReference: d.buyerReference || null,
    purchaseOrderReference: d.purchaseOrderReference || null,
    salesOrderReference: d.salesOrderReference || null,
    contractReference: d.contractReference || null,
    paymentTermsText: d.paymentTermsText || null,
    paymentMeansCode: d.paymentMeansCode,
    paymentReference: d.paymentReference || null,
    taxExemptionReason: d.taxExemptionReason || null,
    seller: {
      name: c?.companyName ?? "",
      street: c?.street ?? "",
      zip: c?.zip ?? "",
      city: c?.city ?? "",
      countryCode: c?.countryCode ?? "DE",
      vatId: c?.vatId,
      taxNumber: c?.taxNumber,
      email: c?.email,
      phone: c?.phone,
      contactName: c?.ownerName,
      legalForm: c?.legalForm,
      registerCourt: c?.registerCourt,
      registerNumber: c?.registerNumber,
      iban: snapshot?.sellerIban ?? c?.iban,
      bic: snapshot?.sellerBic ?? c?.bic,
      accountHolder: snapshot?.sellerAccountName ?? c?.accountHolder,
      isSmallBusiness: extra.smallBusiness ?? c?.isSmallBusiness,
    },
    buyer: {
      name: d.buyer.name,
      contact: d.buyer.contact,
      street: d.buyer.street,
      zip: d.buyer.zip,
      city: d.buyer.city,
      countryCode: d.buyer.countryCode,
      vatId: d.buyer.vatId || null,
      email: d.buyer.email || null,
      leitwegId: d.leitwegId || null,
      customerNumber: d.buyer.customerNumber || null,
    },
    language: d.language,
    // Richtwerte gibt es nur in Angeboten; die XRechnung enthält ausschließlich verbindliche Positionen
    items: draftItemsToCalc(d.items).filter((it) => !it.estimate),
  };
}
