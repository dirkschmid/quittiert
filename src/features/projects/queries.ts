import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { budgetFromQuotes, quotesByProject } from "./project-quotes";

/**
 * Projekte inkl. Verbrauch: erfasste Stunden gesamt, abrechenbarer Wert (Minuten × Satz),
 * davon abgerechnet / offen. Budget-Fortschritt je nach Budgetart (Stunden oder Euro). Hat das Projekt ein
 * angenommenes Angebot, kommt das Budget von dort statt aus dem Projekt (ein Budget, nicht zwei).
 */
export async function listProjects(customerId?: string) {
  const rows = await db.project.findMany({
    where: customerId ? { customerId } : {},
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    include: {
      customer: { select: { id: true, companyName: true, contactName: true } },
      timeEntries: { select: { durationMinutes: true, hourlyRate: true, billable: true, invoiced: true, date: true, invoiceId: true, quoteId: true, quoteSection: true } },
    },
  });
  const ids = rows.map((p) => p.id);
  const [net, quotes] = await Promise.all([
    invoicedNetByProject(ids, rows.flatMap((p) => p.timeEntries.map((e) => ({ projectId: p.id, invoiceId: e.invoiceId, minutes: e.durationMinutes })))),
    quotesByProject(ids),
  ]);
  return rows.map((p) => {
    const fromQuote = budgetFromQuotes(quotes.get(p.id) ?? []);
    let minutes = 0, budgetMinutes = 0, billableMinutes = 0, value = 0, invoicedValue = 0;
    let lastDate: Date | null = null;
    for (const e of p.timeEntries) {
      minutes += e.durationMinutes;
      // Zeit auf einem Tagessatz-Abschnitt zählt nicht gegen das Stundenbudget, sondern gegen dessen Tage
      if (!fromQuote?.outside.has(`${e.quoteId}|${e.quoteSection}`)) budgetMinutes += e.durationMinutes;
      if (e.billable) {
        billableMinutes += e.durationMinutes;
        const v = (e.durationMinutes / 60) * e.hourlyRate.toNumber();
        value += v;
        if (e.invoiced) invoicedValue += v;
      }
      if (!lastDate || e.date > lastDate) lastDate = e.date;
    }
    const budgetType = fromQuote?.type ?? p.budgetType;
    const budget = fromQuote?.value ?? p.budget?.toNumber() ?? null;
    const invoicedNet = Math.round((net.get(p.id) ?? 0) * 100) / 100;
    const used = budgetType === "HOURS" ? budgetMinutes / 60 : value;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      color: p.color,
      status: p.status,
      hourlyRate: p.hourlyRate?.toNumber() ?? null,
      budgetType,
      budget,
      /** Angebote, aus denen das Budget stammt; leer, wenn das Projekt ein eigenes Budget hat */
      budgetFrom: fromQuote?.numbers ?? [],
      /** Eigenes Budget aus dem Projektdialog (gilt nur ohne angenommenes Angebot) */
      ownBudget: { type: p.budgetType, value: p.budget?.toNumber() ?? null },
      customerId: p.customer.id,
      customerName: p.customer.companyName ?? p.customer.contactName ?? "—",
      minutes,
      billableMinutes,
      value: Math.round(value * 100) / 100,
      invoicedValue: Math.round(invoicedValue * 100) / 100,
      /** Netto aus festgeschriebenen Rechnungen, anteilig nach Minuten, wenn eine Rechnung mehrere Projekte enthält */
      invoicedNet,
      /** Berechnetes Netto durch alle erfassten Stunden, auch die nicht abrechenbaren */
      effectiveRate: minutes > 0 && invoicedNet > 0 ? Math.round((invoicedNet / (minutes / 60)) * 100) / 100 : null,
      used: Math.round(used * 100) / 100,
      progress: budget ? used / budget : null,
      lastActivity: lastDate?.toISOString() ?? null,
      entryCount: p.timeEntries.length,
    };
  });
}

export type ProjectRow = Awaited<ReturnType<typeof listProjects>>[number];

/**
 * Was auf den Rechnungen steht, je Projekt: Netto festgeschriebener Rechnungen (ohne Entwürfe und Stornos). Ist eine
 * Rechnung einem Projekt zugeordnet (etwa eine Festpreis-Rechnung aus dem Angebot), zählt sie dort ganz. Sonst bekommt
 * jedes Projekt, dessen Zeiten darin stecken, seinen Anteil nach Minuten.
 */
export async function invoicedNetByProject(projectIds: string[], entries: { projectId: string; invoiceId: string | null; minutes: number }[]) {
  const invoiceIds = [...new Set(entries.map((e) => e.invoiceId).filter((v): v is string => !!v))];
  const result = new Map<string, number>();
  const finalized: Prisma.DocumentWhereInput = { finalizedAt: { not: null }, status: { notIn: ["DRAFT", "CANCELLED"] } };
  const [docs, perInvoice, assigned] = await Promise.all([
    invoiceIds.length ? db.document.findMany({ where: { id: { in: invoiceIds }, ...finalized }, select: { id: true, netTotal: true, projectId: true } }) : [],
    invoiceIds.length ? db.timeEntry.groupBy({ by: ["invoiceId"], where: { invoiceId: { in: invoiceIds } }, _sum: { durationMinutes: true } }) : [],
    projectIds.length ? db.document.findMany({ where: { type: "INVOICE", projectId: { in: projectIds }, ...finalized }, select: { projectId: true, netTotal: true } }) : [],
  ]);
  for (const d of assigned) result.set(d.projectId!, (result.get(d.projectId!) ?? 0) + d.netTotal.toNumber());
  // Zugeordnete Rechnungen sind oben schon ganz gezählt
  const netOf = new Map(docs.filter((d) => !d.projectId).map((d) => [d.id, d.netTotal.toNumber()]));
  const totalMin = new Map(perInvoice.map((g) => [g.invoiceId, g._sum.durationMinutes ?? 0]));
  for (const e of entries) {
    if (!e.invoiceId || !netOf.has(e.invoiceId)) continue;
    const total = totalMin.get(e.invoiceId) ?? 0;
    if (total > 0) result.set(e.projectId, (result.get(e.projectId) ?? 0) + (netOf.get(e.invoiceId)! * e.minutes) / total);
  }
  return result;
}
