import "server-only";
import { db } from "@/lib/db";

/**
 * Projekte inkl. Verbrauch: erfasste Stunden gesamt, abrechenbarer Wert (Minuten × Satz),
 * davon abgerechnet / offen. Budget-Fortschritt je nach Budgetart (Stunden oder Euro).
 */
export async function listProjects(customerId?: string) {
  const rows = await db.project.findMany({
    where: customerId ? { customerId } : {},
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    include: {
      customer: { select: { id: true, companyName: true, contactName: true } },
      timeEntries: { select: { durationMinutes: true, hourlyRate: true, billable: true, invoiced: true, date: true, invoiceId: true } },
    },
  });
  const net = await invoicedNetByProject(rows.flatMap((p) => p.timeEntries.map((e) => ({ projectId: p.id, invoiceId: e.invoiceId, minutes: e.durationMinutes }))));
  return rows.map((p) => {
    let minutes = 0, billableMinutes = 0, value = 0, invoicedValue = 0;
    let lastDate: Date | null = null;
    for (const e of p.timeEntries) {
      minutes += e.durationMinutes;
      if (e.billable) {
        billableMinutes += e.durationMinutes;
        const v = (e.durationMinutes / 60) * e.hourlyRate.toNumber();
        value += v;
        if (e.invoiced) invoicedValue += v;
      }
      if (!lastDate || e.date > lastDate) lastDate = e.date;
    }
    const budget = p.budget?.toNumber() ?? null;
    const invoicedNet = Math.round((net.get(p.id) ?? 0) * 100) / 100;
    const used = p.budgetType === "HOURS" ? minutes / 60 : value;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      color: p.color,
      status: p.status,
      hourlyRate: p.hourlyRate?.toNumber() ?? null,
      budgetType: p.budgetType,
      budget,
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
 * Was auf den Rechnungen steht, je Projekt: Netto festgeschriebener Rechnungen (ohne Entwürfe und Stornos). Enthält eine
 * Rechnung Zeiten aus mehreren Projekten, bekommt jedes seinen Anteil nach Minuten.
 */
async function invoicedNetByProject(entries: { projectId: string; invoiceId: string | null; minutes: number }[]) {
  const invoiceIds = [...new Set(entries.map((e) => e.invoiceId).filter((v): v is string => !!v))];
  const result = new Map<string, number>();
  if (invoiceIds.length === 0) return result;
  const [docs, perInvoice] = await Promise.all([
    db.document.findMany({ where: { id: { in: invoiceIds }, finalizedAt: { not: null }, status: { notIn: ["DRAFT", "CANCELLED"] } }, select: { id: true, netTotal: true } }),
    db.timeEntry.groupBy({ by: ["invoiceId"], where: { invoiceId: { in: invoiceIds } }, _sum: { durationMinutes: true } }),
  ]);
  const netOf = new Map(docs.map((d) => [d.id, d.netTotal.toNumber()]));
  const totalMin = new Map(perInvoice.map((g) => [g.invoiceId, g._sum.durationMinutes ?? 0]));
  for (const e of entries) {
    if (!e.invoiceId || !netOf.has(e.invoiceId)) continue;
    const total = totalMin.get(e.invoiceId) ?? 0;
    if (total > 0) result.set(e.projectId, (result.get(e.projectId) ?? 0) + (netOf.get(e.invoiceId)! * e.minutes) / total);
  }
  return result;
}
