import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { paymentState } from "@/lib/payments";

/**
 * Leitet Status, paidAmount und paidAt einer Rechnung aus ihren Zahlungen ab.
 * Muss nach JEDER Änderung an Zahlungen innerhalb derselben Transaktion laufen.
 * Ein manuell gesetztes „Überfällig“ bleibt erhalten, solange nichts gezahlt wurde.
 */
export async function syncPaymentStatus(tx: Prisma.TransactionClient, documentId: string) {
  const doc = await tx.document.findUniqueOrThrow({
    where: { id: documentId },
    select: { status: true, grossTotal: true, payments: { select: { amount: true, paymentDate: true } } },
  });
  const s = paymentState(doc.grossTotal, doc.payments);
  const status = s.status === "OPEN" ? (doc.status === "OVERDUE" ? "OVERDUE" : "OPEN") : s.status;
  await tx.document.update({
    where: { id: documentId },
    data: { status, paidAmount: s.paid, paidAt: s.paidAt },
  });
  return s;
}
