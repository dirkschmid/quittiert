import { toDateInput } from "@/lib/dates";
import type { OcrDetected, ReceiptDraft, ReceiptStatusValue, ReverseChargeOption, TaxRateOption } from "./types";

const dec = (v: { toString(): string } | null | undefined) => (v == null ? null : Number(v.toString()));
export const fmtAmount = (v: number | null | undefined) =>
  v == null ? "" : v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export type ReceiptRowDb = {
  id: string;
  status: string;
  supplierName: string | null;
  receiptDate: Date | null;
  receiptNumber: string | null;
  description: string | null;
  netAmount: { toString(): string } | null;
  taxRate: { toString(): string } | null;
  taxAmount: { toString(): string } | null;
  grossAmount: { toString(): string } | null;
  taxLines: string | null;
  reverseCharge?: string | null;
  skr03Account: string | null;
  clarifyNote?: string | null;
  entertainmentOccasion?: string | null;
  entertainmentGuests?: string | null;
  paidAt: Date | null;
  supplierVatId?: string | null;
  supplierIban?: string | null;
  dueDate?: Date | null;
  einvoiceFormat?: string | null;
  fileName: string;
  filePath: string;
  mimeType: string;
  fileSize: number;
  fileSha256: string;
  thumbnailDataUrl: string | null;
  ocrText: string | null;
  ocrConfidence: number | null;
  ocrSource: string | null;
  ocrDetected: string | null;
  bookedAt: Date | null;
  createdAt: Date;
};

export function rowToDraft(r: ReceiptRowDb): ReceiptDraft {
  const lines = r.taxLines ? (JSON.parse(r.taxLines) as { rate: number; net: number; tax: number }[]) : [];
  const rate = dec(r.taxRate);
  return {
    supplierName: r.supplierName ?? "",
    receiptDate: toDateInput(r.receiptDate),
    receiptNumber: r.receiptNumber ?? "",
    description: r.description ?? "",
    grossAmount: fmtAmount(dec(r.grossAmount)),
    netAmount: fmtAmount(dec(r.netAmount)),
    taxAmount: fmtAmount(dec(r.taxAmount)),
    taxRate: lines.length > 1 ? "mixed" : ((rate == null ? "19" : String(rate)) as TaxRateOption),
    taxLines: lines.map((l) => ({ rate: l.rate, net: fmtAmount(l.net), tax: fmtAmount(l.tax) })),
    reverseCharge: (r.reverseCharge ?? "") as ReverseChargeOption,
    skr03Account: r.skr03Account ?? "",
    entertainmentOccasion: r.entertainmentOccasion ?? "",
    entertainmentGuests: r.entertainmentGuests ?? "",
    paid: !!r.paidAt,
    paidAt: toDateInput(r.paidAt),
  };
}

export function rowToDetail(r: ReceiptRowDb) {
  return {
    id: r.id,
    status: r.status as ReceiptStatusValue,
    clarifyNote: r.clarifyNote ?? null,
    draft: rowToDraft(r),
    file: { name: r.fileName, mime: r.mimeType, size: r.fileSize, sha256: r.fileSha256, available: !!r.filePath },
    ocr: {
      text: r.ocrText,
      confidence: r.ocrConfidence,
      source: r.ocrSource,
      detected: (r.ocrDetected ? JSON.parse(r.ocrDetected) : {}) as OcrDetected,
    },
    supplier: { vatId: r.supplierVatId ?? null, iban: r.supplierIban ?? null, dueDate: r.dueDate ? toDateInput(r.dueDate) : null },
    einvoiceFormat: r.einvoiceFormat ?? null,
    bookedAt: r.bookedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

export type ReceiptDetail = ReturnType<typeof rowToDetail>;
