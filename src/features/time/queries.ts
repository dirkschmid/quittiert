import "server-only";
import { db } from "@/lib/db";
import { asRounding } from "@/lib/time-rounding";
import { toDateInput } from "@/lib/dates";
import { quotesByProject } from "@/features/projects/project-quotes";
import { trackableSections } from "./quote-sections";

/** Stammdaten für Stoppuhr, Schnellerfassung und Abrechnungsdialog. */
export async function getTrackerContext() {
  const [customers, projects, services, company, anyEntry] = await Promise.all([
    db.customer.findMany({ where: { archivedAt: null }, orderBy: [{ companyName: "asc" }, { contactName: "asc" }], select: { id: true, companyName: true, contactName: true, shortCode: true, language: true } }),
    db.project.findMany({ where: { status: { not: "COMPLETED" } }, orderBy: { name: "asc" }, select: { id: true, name: true, color: true, customerId: true, hourlyRate: true, status: true } }),
    db.serviceItem.findMany({ where: { archivedAt: null }, orderBy: { title: "asc" } }),
    db.companySettings.findUnique({ where: { id: 1 }, select: { defaultHourlyRate: true, timeRoundingStep: true, timeRoundingMode: true } }),
    db.timeEntry.findFirst({ select: { id: true } }),
  ]);
  // Abschnitte der verbindlichen Angebote je Projekt: beim Erfassen wählbar (Stufe 3)
  const ids = projects.map((p) => p.id);
  const [quotes, recent] = await Promise.all([
    quotesByProject(ids),
    // Zuletzt genutzter Abschnitt je Projekt: Vorbelegung beim Erfassen und für die Stoppuhr
    db.timeEntry.findMany({ where: { projectId: { in: ids }, quoteSection: { not: null } }, orderBy: { createdAt: "desc" }, distinct: ["projectId"], select: { projectId: true, quoteId: true, quoteSection: true } }),
  ]);
  const lastOf = new Map(recent.map((r) => [r.projectId, `${r.quoteId}|${r.quoteSection}`]));
  const sectionsOf = (projectId: string) => trackableSections(quotes.get(projectId) ?? []);
  return {
    customers: customers.map((c) => ({ id: c.id, name: c.companyName ?? c.contactName ?? "—", shortCode: c.shortCode, language: c.language as string | undefined }) as { id: string; name: string; shortCode: string | null; language?: string }),
    projects: projects.map((p) => ({ id: p.id, name: p.name, color: p.color, customerId: p.customerId, hourlyRate: p.hourlyRate?.toNumber() ?? null, status: p.status, sections: sectionsOf(p.id), lastSection: sectionsOf(p.id).some((x) => `${x.quoteId}|${x.key}` === lastOf.get(p.id)) ? lastOf.get(p.id)! : null })),
    services: services.map((s) => ({ id: s.id, title: s.title, description: s.description, defaultRate: s.defaultRate.toNumber(), unit: s.unit, taxRate: s.taxRate.toNumber() })),
    defaultHourlyRate: company?.defaultHourlyRate.toNumber() ?? 95,
    /** Rundungsregel: Das Formular zeigt die Dauer, die gespeichert wird */
    rounding: asRounding(company?.timeRoundingStep, company?.timeRoundingMode),
    /** Schon einmal Zeiten erfasst? Sonst zeigt die Kopfzeile nur einen kleinen Stoppuhr-Knopf */
    hasEntries: !!anyEntry,
  };
}

export type TrackerContext = Awaited<ReturnType<typeof getTrackerContext>>;

export async function listTimeEntries(filter: { projectId?: string } = {}) {
  const rows = await db.timeEntry.findMany({
    where: filter.projectId ? { projectId: filter.projectId } : undefined,
    orderBy: [{ date: "desc" }, { startTime: "desc" }, { createdAt: "desc" }],
    include: {
      customer: { select: { companyName: true, contactName: true } },
      project: { select: { name: true, color: true } },
      serviceItem: { select: { title: true } },
      invoice: { select: { id: true, number: true, status: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    description: r.description,
    date: toDateInput(r.date),
    startTime: r.startTime?.toISOString() ?? null,
    endTime: r.endTime?.toISOString() ?? null,
    durationMinutes: r.durationMinutes,
    hourlyRate: r.hourlyRate.toNumber(),
    billable: r.billable,
    invoiced: r.invoiced,
    customerId: r.customerId,
    customerName: r.customer.companyName ?? r.customer.contactName ?? "—",
    projectId: r.projectId,
    projectName: r.project?.name ?? null,
    projectColor: r.project?.color ?? null,
    serviceItemId: r.serviceItemId,
    serviceTitle: r.serviceItem?.title ?? null,
    quoteId: r.quoteId,
    quoteSection: r.quoteSection,
    invoice: r.invoice ? { id: r.invoice.id, number: r.invoice.number, draft: r.invoice.status === "DRAFT" } : null,
  }));
}

export type TimeEntryRow = Awaited<ReturnType<typeof listTimeEntries>>[number];
