import "server-only";
import { db } from "@/lib/db";
import { computeSmallBusinessMonitor } from "@/lib/reports";
import type { SmallBusinessBasis } from "@/lib/small-business-guard";
import { loadDocuments } from "@/features/reports/queries";

/**
 * Zahlen für die Kleinunternehmer-Prognose beim Festschreiben. Eingänge kommen aus demselben Monitor wie in den
 * Berichten; dazu die offenen Restbeträge festgeschriebener, nicht stornierter Rechnungen des Jahres (netto).
 */
export async function getSmallBusinessBasis(year = new Date().getFullYear()): Promise<SmallBusinessBasis> {
  const [docs, invoices] = await Promise.all([
    loadDocuments(),
    db.document.findMany({
      where: {
        type: "INVOICE",
        finalizedAt: { not: null },
        status: { notIn: ["DRAFT", "CANCELLED"] },
        issueDate: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) },
      },
      select: { netTotal: true, grossTotal: true, payments: { select: { amount: true } } },
    }),
  ]);
  const monitor = computeSmallBusinessMonitor(docs, year);
  let open = 0;
  for (const inv of invoices) {
    const gross = inv.grossTotal.toNumber();
    if (gross <= 0) continue;
    const paid = inv.payments.reduce((s, p) => s + p.amount.toNumber(), 0);
    const share = Math.max(0, gross - paid) / gross;
    open += inv.netTotal.toNumber() * share;
  }
  return { year, received: monitor.currentYear.revenue, open: Math.round(open * 100) / 100, priorYear: monitor.priorYear.revenue };
}
