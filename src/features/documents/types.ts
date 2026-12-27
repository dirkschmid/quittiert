import type { TaxCategory } from "@/lib/calc";
import type { DocumentStructure } from "./structure";
import type { AddressForm } from "@/lib/address-form";
import type { DocLang } from "@/lib/doc-i18n";

/** Art der Seite/des Editors */
export type DocumentKind = "QUOTE" | "INVOICE";
/** Gespeicherte Dokumentart – Stornorechnungen entstehen nur per „Stornorechnung erstellen“ */
export type DocumentType = DocumentKind | "CANCELLATION";

export type DocumentStatusValue =
  | "DRAFT"
  | "OPEN"
  | "ACCEPTED"
  | "REJECTED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED"
  | "SUPERSEDED";

/** Position im Editor – Zahlen als Strings, damit deutsche Eingaben ("1.234,50") erhalten bleiben. */
export type DraftItem = {
  key: string;
  articleNumber: string;
  title: string;
  description: string;
  quantity: string;
  unitCode: string;
  unitPrice: string;
  discountPercent: string;
  taxRate: string;
  taxCategory: TaxCategory;
  /** Kennung des Abschnitts (z. B. "A1"), "" = ohne Abschnitt */
  section: string;
  /** unverbindlicher Richtwert (nur Angebote), zählt nicht zur Summe */
  estimate: boolean;
  /** Obergrenze einer Mengenspanne, "" = keine Spanne */
  quantityMax: string;
  /** Weiterberechneter Beleg (nur Rechnungen) */
  receiptId?: string;
};

export type BuyerSnapshot = {
  name: string;
  contact: string;
  street: string;
  zip: string;
  city: string;
  countryCode: string;
  vatId: string;
  email: string;
  customerNumber: string;
};

/** Bearbeitbarer Zustand eines Angebots / einer Rechnung (Datumswerte als YYYY-MM-DD). */
export type DocumentDraft = {
  type: DocumentKind;
  customerId: string | null;
  /** Projekt des Kunden, zu dem das Dokument gehört (optional) */
  projectId?: string | null;
  buyer: BuyerSnapshot;
  templateId: string | null;
  issueDate: string;
  serviceDateStart: string;
  serviceDateEnd: string;
  dueDate: string;
  validUntil: string;
  subject: string;
  introText: string;
  closingText: string;
  items: DraftItem[];
  // E-Rechnung
  leitwegId: string;
  buyerReference: string;
  purchaseOrderReference: string;
  salesOrderReference: string;
  contractReference: string;
  paymentTermsText: string;
  paymentMeansCode: string;
  paymentReference: string;
  taxExemptionReason: string;
  /** Gliederung mehrteiliger Angebote, null = einfache Positionsliste */
  structure: DocumentStructure | null;
  /** Dokumentsprache: feste Beschriftungen, Standardtexte, E-Mail-Text */
  language: DocLang;
  /** Per Sie oder Du: Anrede, Standardtexte, E-Mail-Text */
  addressForm: AddressForm;
};

export const EMPTY_BUYER: BuyerSnapshot = {
  name: "",
  contact: "",
  street: "",
  zip: "",
  city: "",
  countryCode: "DE",
  vatId: "",
  email: "",
  customerNumber: "",
};

export const newItem = (taxRate = "19"): DraftItem => ({
  key: Math.random().toString(36).slice(2, 10),
  articleNumber: "",
  title: "",
  description: "",
  quantity: "1",
  unitCode: "C62",
  unitPrice: "",
  discountPercent: "",
  taxRate,
  taxCategory: Number(taxRate) > 0 ? "S" : "E",
  section: "",
  estimate: false,
  quantityMax: "",
});

/** Gründe für 0 % USt (UNCL 5305) – für die E-Rechnung zwingend zu unterscheiden. */
export const ZERO_RATE_CATEGORIES: { value: TaxCategory; label: string; note: string }[] = [
  { value: "E", label: "Steuerbefreit (z. B. § 4 UStG)", note: "Befreiungsgrund angeben" },
  { value: "AE", label: "Reverse Charge (§ 13b UStG)", note: "Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge gemäß § 13b UStG)." },
  { value: "K", label: "Innergemeinschaftliche Lieferung", note: "Steuerfreie innergemeinschaftliche Lieferung (§ 4 Nr. 1b UStG)" },
  { value: "G", label: "Ausfuhrlieferung (Drittland)", note: "Steuerfreie Ausfuhrlieferung (§ 4 Nr. 1a UStG)" },
  { value: "Z", label: "Nullsatz (z. B. § 12 Abs. 3 UStG)", note: "Umsatzsteuersatz 0 %" },
];
