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
      timeEntries: { select: { durationMinutes: true, hourlyRate: true, billable: true, invoiced: true, date: true } },
    },
  });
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
      used: Math.round(used * 100) / 100,
      progress: budget ? used / budget : null,
      lastActivity: lastDate?.toISOString() ?? null,
      entryCount: p.timeEntries.length,
    };
  });
}

export type ProjectRow = Awaited<ReturnType<typeof listProjects>>[number];
