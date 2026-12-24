import "server-only";
import { toDateInput } from "@/lib/dates";
import { buildSupplierIndex, suggestFromHistory, supplierKey, type SupplierIndex } from "@/lib/supplier-history";
import { checkEInvoiceTotals, parseEInvoice } from "@/lib/einvoice";
import { db } from "@/lib/db";
import { rowToDetail, type ReceiptRowDb } from "./mappers";
import type { ReceiptStatusValue } from "./types";

export async function getReceipt(id: string) {
  const r = await db.receipt.findUnique({ where: { id }, include: { asset: { select: { id: true, name: true } } } });
  if (!r) return null;
  return { ...rowToDetail(r as unknown as ReceiptRowDb), einvoice: readEInvoice(r.einvoiceXml), asset: r.asset, thumbnail: r.thumbnailDataUrl };
}

/** Strukturierte Rechnung für Ansicht und Formular – Parsing passiert serverseitig. */
function readEInvoice(xml: string | null) {
  if (!xml) return null;
  try {
    const data = parseEInvoice(xml);
    return { xml, data, consistency: checkEInvoiceTotals(data) };
  } catch {
    return null;
  }
}

export async function listReceipts() {
  const rows = await db.receipt.findMany({
    orderBy: [{ receiptDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    select: {
      id: true, status: true, supplierName: true, receiptDate: true, receiptNumber: true, netAmount: true, taxAmount: true,
      grossAmount: true, taxRate: true, taxLines: true, skr03Account: true, clarifyNote: true, paidAt: true, thumbnailDataUrl: true, mimeType: true, filePath: true, createdAt: true, einvoiceFormat: true,
    },
  });
  return rows.map((r) => ({
    id: r.id,
    status: r.status as ReceiptStatusValue,
    supplierName: r.supplierName,
    receiptDate: r.receiptDate?.toISOString() ?? null,
    receiptNumber: r.receiptNumber,
    net: r.netAmount?.toNumber() ?? 0,
    tax: r.taxAmount?.toNumber() ?? 0,
    gross: r.grossAmount?.toNumber() ?? 0,
    taxRate: r.taxLines ? null : (r.taxRate?.toNumber() ?? null),
    account: r.skr03Account,
    clarifyNote: r.clarifyNote,
    paid: !!r.paidAt,
    thumbnail: r.thumbnailDataUrl,
    mime: r.mimeType,
    einvoice: r.einvoiceFormat,
    hasFile: !!r.filePath,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Möglicher Doppelbeleg: gleicher Lieferant + Belegnummer + Betrag (andere Datei, z. B. Foto und Scan). */
export async function findPossibleDuplicate(id: string) {
  const r = await db.receipt.findUnique({ where: { id }, select: { supplierName: true, receiptNumber: true, grossAmount: true } });
  if (!r?.supplierName || !r.grossAmount || !r.receiptNumber) return null;
  return db.receipt.findFirst({
    where: { id: { not: id }, supplierName: r.supplierName, receiptNumber: r.receiptNumber, grossAmount: r.grossAmount },
    select: { id: true, status: true, receiptDate: true },
  });
}

export type ReceiptListRow = Awaited<ReturnType<typeof listReceipts>>[number];

/**
 * Lieferanten-Gedächtnis: verbuchte Belege mit Kategorie, gruppiert nach normalisiertem Lieferantennamen
 * (je höchstens 10, jüngste zuerst). Der aktuelle Beleg zählt nicht mit.
 */
export async function getSupplierIndex(excludeId?: string): Promise<SupplierIndex> {
  const rows = await db.receipt.findMany({
    where: { status: "BOOKED", skr03Account: { not: null }, supplierName: { not: null }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { supplierName: true, skr03Account: true, taxRate: true, taxLines: true, entertainmentOccasion: true, receiptDate: true, createdAt: true },
  });
  return buildSupplierIndex(
    rows.map((r) => ({
      supplierName: r.supplierName,
      account: r.skr03Account!,
      taxRate: r.taxLines ? null : (r.taxRate?.toNumber() ?? null),
      occasion: r.entertainmentOccasion,
      date: toDateInput(r.receiptDate ?? r.createdAt),
    })),
  );
}

/** Vorschlag aus der Historie für einen Lieferanten (null, wenn es keinen früheren Beleg gibt). */
export async function supplierHistoryFor(supplierName: string | null | undefined, excludeId?: string) {
  const key = supplierKey(supplierName);
  if (!key) return null;
  const index = await getSupplierIndex(excludeId);
  return suggestFromHistory(index[key] ?? []);
}
