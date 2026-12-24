import type { TaxLine } from "@/lib/receipt-parser";

/** INBOX = zu prüfen, CLARIFY = Klärungsbedarf (gesichert, nicht verbucht), BOOKED = verbucht */
export type ReceiptStatusValue = "INBOX" | "CLARIFY" | "BOOKED" | "ARCHIVED";
/** Sitz des Anbieters bei Reverse Charge; NONE = geprüft, trifft nicht zu; "" = nicht angegeben */
export type ReverseChargeOption = "" | "EU" | "NON_EU" | "NONE";
export type TaxRateOption = "19" | "7" | "0" | "mixed";

/** Bearbeitbarer Zustand im Erfassungsformular (Beträge als deutsche Strings). */
export type ReceiptDraft = {
  supplierName: string;
  receiptDate: string;
  receiptNumber: string;
  description: string;
  grossAmount: string;
  netAmount: string;
  taxAmount: string;
  taxRate: TaxRateOption;
  taxLines: { rate: number; net: string; tax: string }[];
  /** Nur bei 0 % (§ 13b UStG) */
  reverseCharge: ReverseChargeOption;
  skr03Account: string;
  /** Nur bei Bewirtung (4650): Pflichtangaben */
  entertainmentOccasion: string;
  entertainmentGuests: string;
  paid: boolean;
  paidAt: string;
};

/** Von der OCR erkannte Werte (für die „OCR erkannt“-Markierung). */
export type OcrDetected = Partial<Record<keyof ReceiptDraft, string>>;

export type { TaxLine };
