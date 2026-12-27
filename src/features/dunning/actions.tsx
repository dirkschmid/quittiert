"use server";

import { usesFirstPerson } from "@/features/conditions/blocks";
import { renderToBuffer } from "@react-pdf/renderer";
import { refresh } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { toDateInput, todayInput } from "@/lib/dates";
import { addDaysIso, DUNNING_LEVELS, dunningAmounts, nextDunningLevel } from "@/lib/dunning";
import { writeArchiveFile } from "@/lib/server/document-archive";
import { dbFailure } from "@/lib/server/db-errors";
import { withEmbeddedLogo } from "@/lib/server/logo-storage";
import { loadRenderable } from "@/features/documents/render";
import { DunningPdf } from "./dunning-pdf";

/**
 * Nächste Mahnstufe zu einer überfälligen Rechnung erzeugen: Beträge berechnen, PDF im Vorlagen-Design
 * rendern, revisionssicher archivieren (Geschäftsbrief, § 257 HGB) und in der Mahnhistorie speichern.
 */
export async function createDunningNotice(documentId: string): Promise<ActionResult<{ id: string; level: number }>> {
  const doc = await db.document.findUnique({
    where: { id: documentId },
    select: { id: true, type: true, status: true, number: true, finalizedAt: true, issueDate: true, dueDate: true, grossTotal: true, buyerCustomerNumber: true, addressForm: true, sellerIban: true, payments: { select: { amount: true } }, dunningNotices: { select: { level: true, fee: true } } },
  });
  if (!doc || doc.type !== "INVOICE" || !doc.finalizedAt || !doc.number) return { ok: false, message: "Nur festgeschriebene Rechnungen lassen sich anmahnen" };
  if (doc.status === "CANCELLED") return { ok: false, message: "Die Rechnung ist storniert" };
  const today = todayInput();
  if (!doc.dueDate || toDateInput(doc.dueDate) >= today) return { ok: false, message: "Die Rechnung ist noch nicht überfällig" };
  const level = nextDunningLevel(doc.dunningNotices.map((n) => n.level));
  if (!level) return { ok: false, message: "Alle drei Mahnstufen sind verschickt. Der nächste Schritt wäre Inkasso oder Mahnbescheid." };

  const gross = doc.grossTotal.toNumber();
  const paid = doc.payments.reduce((s, p) => s + p.amount.toNumber(), 0);
  if (gross - paid <= 0.004) return { ok: false, message: "Die Rechnung ist bereits bezahlt" };

  const r = await loadRenderable(documentId);
  if (!r) return { ok: false, message: "Rechnung nicht gefunden" };
  const settings = { feeLevel2: r.company?.dunningFeeLevel2 ?? 5, feeLevel3: r.company?.dunningFeeLevel3 ?? 5, days: r.company?.dunningDays ?? 7 };
  const amounts = dunningAmounts(level, gross, paid, settings, doc.dunningNotices.map((n) => n.fee.toNumber()));
  const dueDate = addDaysIso(today, settings.days);
  const text = {
    level,
    invoiceNumber: doc.number,
    invoiceDate: toDateInput(doc.issueDate),
    originalDueDate: toDateInput(doc.dueDate),
    gross,
    paid,
    ...amounts,
    dueDate,
    issuedAt: today,
    firstPerson: usesFirstPerson(r.company?.legalForm),
    informal: doc.addressForm === "DU",
  };

  try {
    const pdf = await renderToBuffer(
      <DunningPdf template={await withEmbeddedLogo(r.template)} model={r.model} text={text} customerNumber={doc.buyerCustomerNumber} iban={doc.sellerIban ?? r.company?.iban ?? null} />,
    );
    const archived = await writeArchiveFile(new Date().getFullYear(), `${doc.number}_${DUNNING_LEVELS[level].short.replace(/\W+/g, "")}-${level}`, "pdf", new Uint8Array(pdf));
    const notice = await db.dunningNotice.create({
      data: {
        documentId,
        level,
        dueDate: new Date(`${dueDate}T12:00:00`),
        invoiceGross: gross,
        paidAmount: paid,
        openAmount: amounts.open,
        fee: amounts.fee,
        totalDue: amounts.totalDue,
        archivedPdfPath: archived.rel,
        archivedPdfSha256: archived.sha256,
      },
    });
    refresh();
    return { ok: true, message: `${DUNNING_LEVELS[level].title.split(" –")[0]} erstellt`, data: { id: notice.id, level } };
  } catch (e) {
    return dbFailure(e, "Mahnung");
  }
}
