import "server-only";
import { db } from "@/lib/db";
import { extractPdfTextFromBuffer, isReadablePdfText } from "@/lib/pdf-text-core";
import { parseReceiptText } from "@/lib/receipt-parser";
import { checkEInvoiceTotals, einvoiceLabel, parseEInvoice, type EInvoice } from "@/lib/einvoice";
import { extractEInvoice } from "@/lib/server/einvoice-extract";
import { recognizeImage } from "@/lib/server/ocr";
import { suggestAccount } from "@/lib/skr03";
import { readReceiptFile } from "@/lib/server/receipt-storage";
import { getCompanySettings } from "@/features/settings/queries";
import { supplierHistoryFor } from "./queries";
import { fmtAmount } from "./mappers";
import type { OcrDetected } from "./types";

/**
 * Belegtext gewinnen und auswerten:
 *  1. Digitale PDFs → Textebene (exakt, keine OCR nötig)
 *  2. Gescannte PDFs / WebP → vom Browser gerendertes PNG (`renderedImage`) per OCR
 *  3. PNG/JPEG → Originaldatei per OCR
 * Vorher: E-Rechnung (XRechnung-XML oder ZUGFeRD-PDF mit eingebetteter XML) → exakt aus der Struktur, ohne OCR.
 * Bereits vom Nutzer gesetzte Felder werden nie überschrieben.
 */
export async function analyseReceipt(id: string, renderedImage?: Buffer | null) {
  const r = await db.receipt.findUnique({ where: { id } });
  if (!r) throw new Error("Beleg nicht gefunden");
  if (!r.filePath) throw new Error("Zu diesem Beleg ist keine Datei hinterlegt");
  const file = await readReceiptFile(r.filePath);

  const extracted = await extractEInvoice(file, r.mimeType);
  if (extracted) {
    try {
      return await applyEInvoice(r, parseEInvoice(extracted.xml), extracted.xml, extracted.embedded);
    } catch (e) {
      // Kaputte XML in einem PDF: dann eben Textebene/OCR. Eine reine XML-Datei hat keinen anderen Weg.
      if (r.mimeType === "application/xml") throw e;
    }
  }
  if (r.mimeType === "application/xml") throw new Error("Die XML-Datei ist keine lesbare E-Rechnung");

  const company = await getCompanySettings();
  const parse = (t: string) => parseReceiptText(t, { exclude: [company?.companyName ?? "", company?.ownerName ?? ""].filter(Boolean) });

  let text = "";
  let confidence: number | null = null;
  let source: "pdf-text" | "ocr" = "ocr";

  if (r.mimeType === "application/pdf") {
    const pdf = await extractPdfTextFromBuffer(file);
    // Zerlegte Textebene (falsche Zeichenzuordnung der Schrift) nur verwerfen, wenn die OCR ein Bild bekommt. Steht ein
    // Betrag darin, ist sie lesbar: Die Textebene ist genauer und reicht über Seite 1 hinaus, die OCR sieht nur diese.
    const readable = !renderedImage || isReadablePdfText(pdf.text) || parse(pdf.text).grossAmount !== undefined;
    if (pdf.text.replace(/\s/g, "").length >= 40 && readable) {
      text = pdf.text;
      confidence = 100;
      source = "pdf-text";
    }
  }
  if (!text) {
    const image = renderedImage ?? (r.mimeType === "image/png" || r.mimeType === "image/jpeg" ? file : null);
    if (!image) throw new Error("Für gescannte PDFs wird eine gerenderte Seite benötigt");
    const ocr = await recognizeImage(image);
    text = ocr.text;
    confidence = ocr.confidence;
  }

  const parsed = parse(text);
  // Fremde Währung: Beträge nicht als Euro übernehmen. Das Formular nennt sie und fragt nach dem abgebuchten Euro-Betrag.
  if (parsed.currency) parsed.grossAmount = parsed.netAmount = parsed.taxAmount = parsed.taxLines = undefined;

  const detected: OcrDetected = {};
  if (parsed.supplierName) detected.supplierName = parsed.supplierName;
  if (parsed.receiptDate) detected.receiptDate = parsed.receiptDate;
  if (parsed.receiptNumber) detected.receiptNumber = parsed.receiptNumber;
  if (parsed.grossAmount !== undefined) detected.grossAmount = fmtAmount(parsed.grossAmount);
  if (parsed.netAmount !== undefined) detected.netAmount = fmtAmount(parsed.netAmount);
  if (parsed.taxAmount !== undefined) detected.taxAmount = fmtAmount(parsed.taxAmount);
  if (parsed.taxLines) detected.taxRate = "mixed";
  else if (parsed.taxRate !== undefined) detected.taxRate = String(parsed.taxRate) as OcrDetected["taxRate"];
  // Lieferanten-Gedächtnis vor Schlagwörtern: so wie du diesen Lieferanten bisher zugeordnet hast
  const history = await supplierHistoryFor(r.supplierName ?? parsed.supplierName, id);
  if (history) parsed.skr03Account = history.code;
  if (parsed.skr03Account) detected.skr03Account = parsed.skr03Account;
  // Steuersatz aus der Historie nur, wenn der Beleg selbst keinen hergibt und noch nichts eingetragen ist
  const gross = r.grossAmount?.toNumber() ?? parsed.grossAmount;
  if (history?.taxRate != null && parsed.taxRate === undefined && !parsed.taxLines && r.taxRate == null && gross !== undefined && r.netAmount == null && r.taxAmount == null) {
    const net = Math.round((gross / (1 + history.taxRate / 100)) * 100) / 100;
    parsed.taxRate = history.taxRate;
    parsed.netAmount = net;
    parsed.taxAmount = Math.round((gross - net) * 100) / 100;
  }

  const keep = <T,>(current: T | null, next: T | undefined) => (current ?? next ?? null) as T | null;
  await db.receipt.update({
    where: { id },
    data: {
      ocrText: text.slice(0, 20000),
      ocrConfidence: confidence,
      ocrSource: source,
      ocrDetected: JSON.stringify(detected),
      supplierName: keep(r.supplierName, parsed.supplierName),
      receiptDate: r.receiptDate ?? (parsed.receiptDate ? new Date(`${parsed.receiptDate}T12:00:00`) : null),
      receiptNumber: keep(r.receiptNumber, parsed.receiptNumber),
      grossAmount: r.grossAmount ?? parsed.grossAmount ?? null,
      netAmount: r.netAmount ?? parsed.netAmount ?? null,
      taxAmount: r.taxAmount ?? parsed.taxAmount ?? null,
      taxRate: r.taxRate ?? parsed.taxRate ?? null,
      taxLines: r.taxLines ?? (parsed.taxLines ? JSON.stringify(parsed.taxLines) : null),
      skr03Account: keep(r.skr03Account, parsed.skr03Account),
    },
  });

  return { source, confidence, detectedCount: Object.keys(detected).length, consistent: parsed.consistent };
}

type ReceiptRow = NonNullable<Awaited<ReturnType<typeof db.receipt.findUnique>>>;

/** Übernimmt die Werte einer E-Rechnung 1:1. Kein Raten: Was nicht in der XML steht, bleibt leer. */
async function applyEInvoice(r: ReceiptRow, e: EInvoice, xml: string, embedded: boolean) {
  const consistency = checkEInvoiceTotals(e);
  const foreign = e.currency !== "EUR";
  const taxLines = foreign ? [] : e.taxes.map((t) => ({ rate: t.rate, net: t.base, tax: t.tax }));
  const singleRate = e.taxes.length === 1 ? e.taxes[0].rate : null;
  const lineText = e.lines.map((l) => l.name).filter(Boolean).join(", ");
  const history = await supplierHistoryFor(r.supplierName ?? e.seller.name, r.id);
  const account = suggestAccount(`${lineText}\n${e.notes.join("\n")}`, e.seller.name, e.totals.net, history);
  const date = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`) : null);
  // Gutschrift (381): Beträge bleiben positiv, die Art steht in der Beschreibung
  const description = [e.isCreditNote ? "Gutschrift" : "", lineText].filter(Boolean).join(": ").slice(0, 300) || null;

  const detected: OcrDetected = {};
  if (e.seller.name) detected.supplierName = e.seller.name;
  if (e.issueDate) detected.receiptDate = e.issueDate;
  if (e.number) detected.receiptNumber = e.number;
  // Fremde Währung: Beträge nicht als Euro übernehmen (siehe oben)
  if (!foreign) {
    detected.grossAmount = fmtAmount(e.totals.gross);
    detected.netAmount = fmtAmount(e.totals.net);
    detected.taxAmount = fmtAmount(e.totals.tax);
  }
  detected.taxRate = taxLines.length > 1 ? "mixed" : (String(singleRate ?? 0) as OcrDetected["taxRate"]);
  if (account) detected.skr03Account = account;

  const keep = <T,>(current: T | null, next: T | null | undefined) => (current ?? next ?? null) as T | null;
  await db.receipt.update({
    where: { id: r.id },
    data: {
      ocrText: [e.seller.name, e.number, lineText, foreign ? `Gesamtbetrag ${e.totals.gross.toFixed(2)} ${e.currency}` : "", ...e.notes].filter(Boolean).join("\n").slice(0, 20000),
      ocrConfidence: consistency.ok ? 100 : null,
      ocrSource: "einvoice",
      ocrDetected: JSON.stringify(detected),
      einvoiceFormat: einvoiceLabel(e.syntax, embedded),
      einvoiceXml: xml.slice(0, 2_000_000),
      supplierName: keep(r.supplierName, e.seller.name || null),
      supplierVatId: keep(r.supplierVatId, e.seller.vatId || null),
      supplierIban: keep(r.supplierIban, e.payment.iban || null),
      receiptDate: r.receiptDate ?? date(e.issueDate),
      dueDate: r.dueDate ?? date(e.dueDate),
      receiptNumber: keep(r.receiptNumber, e.number || null),
      description: keep(r.description, description),
      grossAmount: r.grossAmount ?? (foreign ? null : e.totals.gross),
      netAmount: r.netAmount ?? (foreign ? null : e.totals.net),
      taxAmount: r.taxAmount ?? (foreign ? null : e.totals.tax),
      taxRate: r.taxRate ?? singleRate,
      taxLines: r.taxLines ?? (taxLines.length > 1 ? JSON.stringify(taxLines) : null),
      skr03Account: keep(r.skr03Account, account),
    },
  });
  return { source: "einvoice" as const, confidence: 100, detectedCount: Object.keys(detected).length, consistent: consistency.ok, format: einvoiceLabel(e.syntax, embedded) };
}
