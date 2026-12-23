import "server-only";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import type { BillableReceipt } from "./receipt-lines";

/**
 * Weiterberechnete Belege: Der Bezug steht an der Rechnungsposition (`DocumentItem.receiptId`), am Beleg gibt es
 * keinen eigenen Status. Position gelöscht oder Rechnung storniert heißt damit von selbst: Beleg wieder frei.
 */
const activeInvoice = (excludeId?: string | null) => ({ type: "INVOICE" as const, status: { not: "CANCELLED" as const }, ...(excludeId ? { id: { not: excludeId } } : {}) });

/** Rechnungen, in denen diese Belege schon stehen (ohne stornierte und ohne `excludeId`). */
export async function invoicesForReceipts(ids: string[], excludeId?: string | null) {
  if (!ids.length) return [];
  const rows = await db.documentItem.findMany({
    where: { receiptId: { in: ids }, document: activeInvoice(excludeId) },
    select: { receiptId: true, document: { select: { id: true, number: true, buyerName: true } } },
  });
  return rows.map((r) => ({ receiptId: r.receiptId!, ...r.document }));
}

/** Verbuchte Belege, die noch in keiner anderen Rechnung stehen, neueste zuerst. Anlagen und Gutschriften zählen nicht. */
export async function listBillableReceipts(excludeId?: string): Promise<BillableReceipt[]> {
  const [rows, used] = await Promise.all([
    db.receipt.findMany({
      where: { status: "BOOKED", grossAmount: { gt: 0 }, asset: null },
      orderBy: [{ receiptDate: "desc" }, { createdAt: "desc" }],
      select: { id: true, supplierName: true, receiptNumber: true, receiptDate: true, skr03Account: true, netAmount: true, taxAmount: true, grossAmount: true },
    }),
    db.documentItem.findMany({ where: { receiptId: { not: null }, document: activeInvoice(excludeId) }, select: { receiptId: true } }),
  ]);
  const taken = new Set(used.map((u) => u.receiptId));
  return rows
    .filter((r) => !taken.has(r.id))
    .map((r) => {
      const gross = r.grossAmount!.toNumber();
      return {
        id: r.id,
        supplierName: r.supplierName,
        receiptNumber: r.receiptNumber,
        date: toDateInput(r.receiptDate),
        account: r.skr03Account,
        net: r.netAmount?.toNumber() ?? Math.round((gross - (r.taxAmount?.toNumber() ?? 0)) * 100) / 100,
        gross,
      };
    });
}
