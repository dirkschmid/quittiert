"use server";

import { customerSalutation, newAddressForm } from "@/lib/address-form";
import { EMPTY_STRUCTURE, serializeStructure } from "@/features/documents/structure";
import { refresh } from "next/cache";
import { asRounding, roundMinutes } from "@/lib/time-rounding";
import { z } from "zod";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { calculate } from "@/lib/calc";
import { addDays, fromDateInput, toDateInput, todayInput } from "@/lib/dates";
import { groupEntries, type Grouping } from "@/lib/time-billing";
import { asLang } from "@/lib/doc-i18n";
import { getCompanySettings } from "@/features/settings/queries";
import { allSections, parseStructure } from "@/features/documents/structure";
import { isFlatSection, sectionHourlyRate } from "@/features/documents/billing-progress";
import { resolveRate } from "./rates";

const entrySchema = z
  .object({
    description: z.string().trim().max(300).default(""),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum erforderlich"),
    startTime: z.string().datetime({ offset: true }).nullable().optional(),
    endTime: z.string().datetime({ offset: true }).nullable().optional(),
    durationMinutes: z.number().int().min(1, "Mindestens 1 Minute").max(24 * 60, "Maximal 24 Stunden"),
    customerId: z.string().min(1, "Kunde auswählen"),
    projectId: z.string().nullable().optional(),
    serviceItemId: z.string().nullable().optional(),
    /** Abschnitt eines Angebots des Projekts (Stufe 3), etwa A1 */
    quoteId: z.string().nullable().optional(),
    quoteSection: z.string().trim().max(12).nullable().optional(),
    billable: z.boolean().default(true),
    hourlyRate: z.number().min(0).max(10000).nullable().optional(),
  })
  .refine((d) => !d.startTime || !d.endTime || new Date(d.endTime) > new Date(d.startTime), { path: ["endTime"], message: "Ende liegt vor dem Start" });

export type TimeEntryInput = z.input<typeof entrySchema>;

async function prepare(input: TimeEntryInput) {
  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) return { error: validationFailed(parsed.error) };
  const d = parsed.data;
  const [project, service, company, quote] = await Promise.all([
    d.projectId ? db.project.findUnique({ where: { id: d.projectId } }) : null,
    d.serviceItemId ? db.serviceItem.findUnique({ where: { id: d.serviceItemId } }) : null,
    getCompanySettings(),
    // Ein Abschnitt zählt nur, wenn das Angebot zum gewählten Projekt gehört und den Abschnitt hat; sonst ohne Abschnitt
    d.quoteId && d.quoteSection && d.projectId ? db.document.findFirst({ where: { id: d.quoteId, type: "QUOTE", projectId: d.projectId }, select: { id: true, structure: true, items: { select: { section: true, unitCode: true, unitPrice: true } } } }) : null,
  ]);
  const quoteSection = quote ? allSections(parseStructure(quote.structure)).find((s) => s.section.key === d.quoteSection)?.section : undefined;
  const section = quote && quoteSection ? { quoteId: quote.id, quoteSection: d.quoteSection! } : { quoteId: null, quoteSection: null };
  // Zeit auf einer Pauschale ist in deren Preis enthalten: immer intern, auch von der Stoppuhr
  const flat = !!quoteSection && isFlatSection(quoteSection, quote!.items.filter((i) => i.section === d.quoteSection));
  if (project && project.customerId !== d.customerId)
    return { error: { ok: false as const, message: "Projekt gehört zu einem anderen Kunden", fieldErrors: { projectId: ["Projekt passt nicht zum Kunden"] } } };
  const hourlyRate = resolveRate({
    manual: d.hourlyRate,
    section: section.quoteId && quote ? { rate: sectionHourlyRate(quote.items, section.quoteSection!) } : null,
    project: project ? { hourlyRate: project.hourlyRate?.toNumber() ?? null } : null,
    service: service ? { defaultRate: service.defaultRate.toNumber(), unit: service.unit } : null,
    fallback: company?.defaultHourlyRate ?? 95,
  });
  // Rundungsregel aus den Einstellungen (Stoppuhr wie Eingabe von Hand). Eine Wahrheit je Eintrag: Mit Start rechnet
  // sich das Ende aus Start und gerundeter Dauer, damit Von, Bis und Dauer in der Liste zusammenpassen
  const durationMinutes = roundMinutes(d.durationMinutes, asRounding(company?.timeRoundingStep, company?.timeRoundingMode));
  const startTime = d.startTime ? new Date(d.startTime) : null;
  const endTime = startTime ? new Date(startTime.getTime() + durationMinutes * 60_000) : null;
  return {
    data: {
      description: d.description || service?.title || "Tätigkeit",
      date: fromDateInput(d.date)!,
      startTime,
      endTime,
      durationMinutes,
      customerId: d.customerId,
      projectId: d.projectId || null,
      serviceItemId: d.serviceItemId || null,
      ...section,
      billable: d.billable && !flat,
      hourlyRate,
    },
  };
}

export async function createTimeEntry(input: TimeEntryInput): Promise<ActionResult<{ id: string }>> {
  const p = await prepare(input);
  if ("error" in p) return p.error!;
  const created = await db.timeEntry.create({ data: p.data });
  refresh();
  return { ok: true, message: "Zeit erfasst", data: { id: created.id } };
}

export async function updateTimeEntry(id: string, input: TimeEntryInput): Promise<ActionResult> {
  const existing = await db.timeEntry.findUnique({ where: { id }, select: { invoiced: true } });
  if (!existing) return { ok: false, message: "Eintrag nicht gefunden" };
  if (existing.invoiced) return { ok: false, message: "Abgerechnete Zeiten können nicht geändert werden" };
  const p = await prepare(input);
  if ("error" in p) return p.error!;
  await db.timeEntry.update({ where: { id }, data: p.data });
  refresh();
  return { ok: true, message: "Eintrag aktualisiert" };
}

export async function deleteTimeEntry(id: string): Promise<ActionResult> {
  const existing = await db.timeEntry.findUnique({ where: { id }, select: { invoiced: true } });
  if (!existing) return { ok: false, message: "Eintrag nicht gefunden" };
  if (existing.invoiced) return { ok: false, message: "Abgerechnete Zeiten können nicht gelöscht werden" };
  await db.timeEntry.delete({ where: { id } });
  refresh();
  return { ok: true, message: "Eintrag gelöscht" };
}

/** Offene, abrechenbare Zeiten eines Kunden (für den Abrechnungsdialog). */
export async function getUnbilledEntries(customerId: string) {
  const rows = await db.timeEntry.findMany({
    where: { customerId, billable: true, invoiced: false },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    include: { project: { select: { id: true, name: true, color: true } }, serviceItem: { select: { title: true, titleEn: true, taxRate: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    description: r.description,
    date: toDateInput(r.date),
    durationMinutes: r.durationMinutes,
    hourlyRate: r.hourlyRate.toNumber(),
    projectId: r.projectId,
    projectName: r.project?.name ?? null,
    projectColor: r.project?.color ?? null,
    serviceTitle: r.serviceItem?.title ?? null,
    /** Englische Bezeichnung der Leistung ("" = keine) für Dokumente auf Englisch */
    serviceTitleEn: r.serviceItem?.titleEn ?? "",
    serviceTaxRate: r.serviceItem ? r.serviceItem.taxRate.toNumber() : null,
  }));
}

export type UnbilledEntry = Awaited<ReturnType<typeof getUnbilledEntries>>[number];

/** 1-Klick-Abrechnung: neuer Rechnungsentwurf aus offenen Zeiten, Einträge werden als abgerechnet markiert. */
export async function createInvoiceFromTime(entryIds: string[], grouping: Grouping): Promise<ActionResult<{ id: string }>> {
  if (!entryIds.length) return { ok: false, message: "Keine Zeiten ausgewählt" };
  const entries = await db.timeEntry.findMany({
    where: { id: { in: entryIds } },
    include: { customer: true, project: { select: { name: true } }, serviceItem: { select: { title: true, titleEn: true, taxRate: true } } },
  });
  if (entries.length !== entryIds.length) return { ok: false, message: "Einige Einträge wurden nicht gefunden" };
  if (entries.some((e) => e.invoiced)) return { ok: false, message: "Einige Einträge sind bereits abgerechnet" };
  const customerIds = new Set(entries.map((e) => e.customerId));
  if (customerIds.size > 1) return { ok: false, message: "Bitte nur Zeiten eines Kunden abrechnen" };

  const company = await getCompanySettings();
  const c = entries[0].customer;
  const small = !!company?.isSmallBusiness;
  const lang = asLang(c.language);
  const lines = groupEntries(
    entries.map((e) => ({
      id: e.id,
      description: e.description,
      date: toDateInput(e.date),
      durationMinutes: e.durationMinutes,
      hourlyRate: e.hourlyRate.toNumber(),
      projectName: e.project?.name,
      // Englischer Kunde: englische Bezeichnung der Leistung, falls vorhanden
      serviceTitle: lang === "EN" && e.serviceItem?.titleEn ? e.serviceItem.titleEn : e.serviceItem?.title,
      serviceTaxRate: e.serviceItem ? e.serviceItem.taxRate.toNumber() : null,
    })),
    grouping,
    small ? 0 : 19,
    lang,
  );
  const items = lines.map((l, i) => ({
    position: i + 1,
    title: l.title,
    description: l.description,
    quantity: l.quantity,
    unitCode: "HUR",
    unitPrice: l.unitPrice,
    discountPercent: 0,
    taxRate: small ? 0 : l.taxRate,
    taxCategory: small || l.taxRate === 0 ? "E" : "S",
  }));
  const totals = calculate(items, { smallBusiness: small });
  const dates = entries.map((e) => toDateInput(e.date)).sort();
  const template = await db.documentTemplate.findFirst({ where: { isDefault: true }, select: { id: true } });
  const today = todayInput();

  const invoice = await db.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        type: "INVOICE",
        status: "DRAFT",
        customerId: c.id,
        templateId: template?.id,
        issueDate: fromDateInput(today)!,
        dueDate: fromDateInput(addDays(today, c.paymentTermDays ?? company?.paymentTermDays ?? 14)),
        serviceDateStart: fromDateInput(dates[0]),
        serviceDateEnd: fromDateInput(dates.at(-1)!),
        buyerName: c.companyName ?? c.contactName,
        buyerContact: c.type === "COMPANY" ? c.contactName : null,
        buyerStreet: c.street,
        buyerZip: c.zip,
        buyerCity: c.city,
        buyerCountryCode: c.countryCode,
        buyerVatId: c.vatId,
        buyerEmail: c.email,
        buyerCustomerNumber: c.customerNumber,
        leitwegId: c.leitwegId,
        buyerReference: c.leitwegId ? null : c.buyerReference,
        // Sprache vom Kunden, wie im Editor
        language: lang,
        // Ansprache und eigene Anrede ebenso
        addressForm: newAddressForm(c.addressForm),
        structure: serializeStructure({ ...EMPTY_STRUCTURE, salutation: customerSalutation(c, lang) }),
        netTotal: totals.net,
        taxTotal: totals.tax,
        grossTotal: totals.gross,
        items: { create: items.map((it, i) => ({ ...it, lineNet: totals.lines[i].net })) },
      },
    });
    const marked = await tx.timeEntry.updateMany({ where: { id: { in: entryIds }, invoiced: false }, data: { invoiced: true, invoiceId: doc.id } });
    if (marked.count !== entryIds.length) throw new Error("Zeiten wurden zwischenzeitlich abgerechnet");
    return doc;
  });
  refresh();
  const hours = entries.reduce((s, e) => s + e.durationMinutes, 0) / 60;
  return { ok: true, message: `Rechnungsentwurf mit ${hours.toLocaleString("de-DE", { maximumFractionDigits: 2 })} h erstellt`, data: { id: invoice.id } };
}
