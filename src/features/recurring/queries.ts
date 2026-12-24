import "server-only";
import { db } from "@/lib/db";
import { toDateInput, todayInput } from "@/lib/dates";
import { dueDates, type RecurringInterval } from "@/lib/recurring";
import type { DocumentDraft } from "@/features/documents/types";

export async function listRecurring() {
  const rows = await db.recurringInvoice.findMany({
    orderBy: [{ active: "desc" }, { nextRunDate: "asc" }],
    include: {
      customer: { select: { id: true, companyName: true, contactName: true, customerNumber: true } },
      documents: { select: { id: true, number: true, issueDate: true, status: true }, orderBy: { issueDate: "desc" }, take: 3 },
    },
  });
  const today = todayInput();
  return rows.map((r) => {
    const draft = JSON.parse(r.draft) as Pick<DocumentDraft, "items" | "subject">;
    return {
      id: r.id,
      name: r.name,
      customer: { id: r.customer.id, name: r.customer.companyName ?? r.customer.contactName ?? r.customer.customerNumber },
      interval: r.interval as RecurringInterval,
      nextRunDate: toDateInput(r.nextRunDate),
      endDate: r.endDate ? toDateInput(r.endDate) : "",
      active: r.active,
      autoFinalize: r.autoFinalize,
      net: r.netTotal.toNumber(),
      runCount: r.runCount,
      lastRunAt: r.lastRunAt?.toISOString() ?? null,
      subject: draft.subject,
      items: draft.items,
      dueCount: r.active ? dueDates(toDateInput(r.nextRunDate), r.interval as RecurringInterval, today, r.endDate ? toDateInput(r.endDate) : null).length : 0,
      recent: r.documents.map((d) => ({ id: d.id, number: d.number, issueDate: toDateInput(d.issueDate), status: d.status })),
    };
  });
}

export type RecurringRow = Awaited<ReturnType<typeof listRecurring>>[number];

/** Anzahl fälliger Abo-Rechnungen (alle verpassten Stichtage zusammen) für den Banner. */
export async function countDueRecurring() {
  const today = todayInput();
  const rows = await db.recurringInvoice.findMany({
    where: { active: true, nextRunDate: { lte: new Date(`${today}T23:59:59`) } },
    select: { nextRunDate: true, interval: true, endDate: true },
  });
  return rows.reduce((s, r) => s + dueDates(toDateInput(r.nextRunDate), r.interval as RecurringInterval, today, r.endDate ? toDateInput(r.endDate) : null).length, 0);
}

/** Festgeschriebene Rechnungen als Vorlage für „Neues Abo“: neueste zuerst, ohne Abschläge und Stornos. */
export async function listRecurringSources() {
  const rows = await db.document.findMany({
    where: { type: "INVOICE", finalizedAt: { not: null }, status: { not: "CANCELLED" }, installmentKind: null, customerId: { not: null }, legacy: false },
    orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    take: 30,
    select: { id: true, number: true, buyerName: true, subject: true, netTotal: true },
  });
  return rows.map((r) => ({ id: r.id, number: r.number ?? "", customer: r.buyerName ?? "", subject: r.subject ?? "", net: r.netTotal.toNumber() }));
}

export type RecurringSource = Awaited<ReturnType<typeof listRecurringSources>>[number];
