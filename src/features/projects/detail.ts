import "server-only";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { effectiveStatus } from "@/features/documents/status";
import type { DocumentStatusValue } from "@/features/documents/types";
import { listProjects, type ProjectRow } from "./queries";
import { quotesByProject, type ProjectQuote } from "./project-quotes";

export type ProjectEntry = {
  id: string;
  date: string;
  description: string;
  minutes: number;
  billable: boolean;
  amount: number;
  invoice: { id: string; number: string | null; draft: boolean } | null;
};

export type ProjectInvoice = { id: string; number: string | null; issueDate: string; status: DocumentStatusValue; gross: number; share: number };

export type ProjectDetail = {
  project: ProjectRow;
  entries: ProjectEntry[];
  invoices: ProjectInvoice[];
  /** Netto aus festgeschriebenen Rechnungen, die auf dieses Projekt entfallen (anteilig nach Minuten) */
  invoicedNet: number;
  /** Wert der Zeiten (Stunden × Satz), die in festgeschriebenen Rechnungen stecken. Weicht er vom Berechneten ab, gab es Nachlass oder eine Pauschale */
  invoicedEntryValue: number;
  /** Abrechenbare, noch nicht abgerechnete Minuten und ihr Wert */
  openMinutes: number;
  openValue: number;
  /** Abgerechnetes Netto durch alle erfassten Stunden, auch die nicht abrechenbaren */
  effectiveRate: number | null;
  /** Zugeordnete Angebote, die noch gelten (angenommen, gesendet oder schon abgerechnet) */
  quotes: ProjectQuote[];
  /** Angebote desselben Kunden ohne Projekt, die sich zuordnen lassen (offen oder angenommen) */
  linkable: { id: string; number: string | null; title: string; status: string }[];
};

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/**
 * Projektseite: alle Zeiten, die Rechnungen, in die sie geflossen sind, und der effektive Stundensatz. Enthält eine
 * Rechnung Zeiten aus mehreren Projekten, zählt für dieses Projekt nur sein Anteil nach Minuten (wie in den Auswertungen).
 */
export async function loadProjectDetail(id: string): Promise<ProjectDetail | null> {
  const head = await db.project.findUnique({ where: { id }, select: { customerId: true } });
  if (!head) return null;
  const project = (await listProjects(head.customerId)).find((p) => p.id === id);
  if (!project) return null;

  const rows = await db.timeEntry.findMany({
    where: { projectId: id },
    orderBy: [{ date: "desc" }, { startTime: "desc" }, { createdAt: "desc" }],
    select: {
      id: true, date: true, description: true, durationMinutes: true, billable: true, invoiced: true, hourlyRate: true,
      invoice: { select: { id: true, number: true, status: true } },
    },
  });
  const invoiceIds = [...new Set(rows.map((r) => r.invoice?.id).filter((v): v is string => !!v))];
  // Rechnungen über die Zeiten und Rechnungen, die dem Projekt zugeordnet sind (etwa Festpreis aus dem Angebot)
  const docSelect = { id: true, number: true, issueDate: true, status: true, dueDate: true, grossTotal: true, netTotal: true, finalizedAt: true, projectId: true } as const;
  const [docs, minutesPerInvoice, quotes, linkable] = await Promise.all([
    db.document.findMany({ where: { OR: [{ id: { in: invoiceIds } }, { type: "INVOICE", projectId: id }] }, select: docSelect }),
    db.timeEntry.groupBy({ by: ["invoiceId"], where: { invoiceId: { in: invoiceIds } }, _sum: { durationMinutes: true } }),
    quotesByProject([id]),
    db.document.findMany({
      where: { type: "QUOTE", customerId: head.customerId, projectId: null, finalizedAt: { not: null }, status: { in: ["OPEN", "ACCEPTED"] } },
      select: { id: true, number: true, subject: true, status: true },
      orderBy: { issueDate: "desc" },
      take: 5,
    }),
  ]);
  const totalMin = new Map(minutesPerInvoice.map((g) => [g.invoiceId, g._sum.durationMinutes ?? 0]));
  const ownMin = new Map<string, number>();
  for (const r of rows) if (r.invoice) ownMin.set(r.invoice.id, (ownMin.get(r.invoice.id) ?? 0) + r.durationMinutes);

  const finalized = new Set(docs.filter((d) => d.finalizedAt && d.status !== "DRAFT" && d.status !== "CANCELLED").map((d) => d.id));
  const invoices: ProjectInvoice[] = docs
    .map((d) => {
      // Zugeordnete Rechnungen gehören ganz zum Projekt, sonst zählt der Anteil der Zeiten
      const share = d.projectId === id ? 1 : (totalMin.get(d.id) ?? 0) > 0 ? (ownMin.get(d.id) ?? 0) / totalMin.get(d.id)! : 0;
      return { id: d.id, number: d.number, issueDate: d.issueDate.toISOString(), status: effectiveStatus("INVOICE", d.status as DocumentStatusValue, d.dueDate), gross: d.grossTotal.toNumber(), share };
    })
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate));

  let openMinutes = 0;
  let openValue = 0;
  let invoicedEntryValue = 0;
  const entries: ProjectEntry[] = rows.map((r) => {
    // Ungerundet: Erst die Summen werden auf Cent gerundet. Je Eintrag gerundet (241,67 + 16,67 + 8,33 …) liefen
    // die Rundungen auseinander, 14 h zu 100 € ergaben 1.400,01 € statt 1.400,00 € wie auf der Rechnung.
    const amount = (r.durationMinutes / 60) * r.hourlyRate.toNumber();
    if (r.billable && !r.invoiced) {
      openMinutes += r.durationMinutes;
      openValue += amount;
    }
    if (r.billable && r.invoice && finalized.has(r.invoice.id)) invoicedEntryValue += amount;
    return {
      id: r.id,
      date: toDateInput(r.date),
      description: r.description,
      minutes: r.durationMinutes,
      billable: r.billable,
      amount: r.billable ? amount : 0,
      invoice: r.invoice ? { id: r.invoice.id, number: r.invoice.number, draft: r.invoice.status === "DRAFT" } : null,
    };
  });

  return {
    project,
    entries,
    invoices,
    // Dieselbe Rechnung wie auf der Projektkarte, damit beide Stellen dieselbe Zahl zeigen
    invoicedNet: project.invoicedNet,
    invoicedEntryValue: r2(invoicedEntryValue),
    openMinutes,
    openValue: r2(openValue),
    effectiveRate: project.effectiveRate,
    quotes: quotes.get(id) ?? [],
    linkable: linkable.map((q) => ({ id: q.id, number: q.number, title: q.subject || q.number || "Angebot", status: q.status })),
  };
}
