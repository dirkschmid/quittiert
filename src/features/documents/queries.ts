import "server-only";
import { newAddressForm } from "@/lib/address-form";
import { listBillableReceipts } from "./receipt-billing";
import { followUpState, rejectionLabel } from "./follow-up";
import { optionSections, parseAcceptedOptions } from "./accepted-options";
import { parseStructure } from "./structure";
import { db } from "@/lib/db";
import { getBilledWeeklyLoads } from "@/features/limits/queries";
import { getSmallBusinessBasis } from "./small-business-basis";
import { toDateInput } from "@/lib/dates";
import { peekDocumentNumber } from "@/lib/numbering";
import { DEFAULT_NUMBER_TEMPLATES, suggestCompanyCode } from "@/lib/number-format";
import { getCompanySettings } from "@/features/settings/queries";
import { listTemplates } from "@/features/templates/queries";
import { listConditionBlocks } from "@/features/conditions/queries";
import { latestCorrection } from "./corrections";
import { rowToDraft, type DocumentRow } from "./mappers";
import { paymentMethodLabel } from "@/lib/payments";
import { effectiveStatus, isOverdue, isUndispatched } from "./status";
import { nextDunningLevel } from "@/lib/dunning";
import { quoteRevisionInfo } from "./revision-queries";
import type { DocumentKind, DocumentStatusValue, DocumentType } from "./types";

export async function listDocuments(kind: DocumentKind) {
  const rows = await db.document.findMany({
    // Rechnungsliste zeigt auch Stornorechnungen
    where: kind === "INVOICE" ? { type: { in: ["INVOICE", "CANCELLATION"] } } : { type: kind },
    orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    select: {
      id: true, type: true, number: true, status: true, issueDate: true, dueDate: true, validUntil: true,
      sourceDocument: { select: { number: true } },
      buyerName: true, grossTotal: true, netTotal: true, paidAmount: true, leitwegId: true, createdAt: true, legacy: true, finalizedAt: true,
      sentAt: true, dispatchedAt: true, followedUpAt: true, rejectionReason: true, structure: true, acceptedOptions: true,
      derivedDocuments: { select: { id: true, number: true, type: true, status: true } },
      corrections: { select: { id: true, number: true, status: true } },
      supersededBy: { select: { id: true, number: true, status: true } },
      dunningNotices: { select: { level: true } },
    },
  });
  const now = new Date();
  return rows.map((r) => {
    const type = r.type as DocumentType;
    const billable = type === "INVOICE" && r.status !== "DRAFT" && r.status !== "CANCELLED";
    return {
    id: r.id,
    type,
    number: r.number,
    legacy: r.legacy,
    /** Festgeschrieben, aber noch nicht als versendet markiert */
    undispatched: isUndispatched(r.status, r.finalizedAt, r.dispatchedAt),
    status: r.status as DocumentStatusValue,
    effectiveStatus: effectiveStatus(kind, r.status as DocumentStatusValue, r.dueDate, now),
    issueDate: r.issueDate.toISOString(),
    dueDate: (kind === "INVOICE" ? r.dueDate : r.validUntil)?.toISOString() ?? null,
    buyerName: r.buyerName ?? "—",
    gross: r.grossTotal.toNumber(),
    net: r.netTotal.toNumber(),
    paid: r.paidAmount.toNumber(),
    open: billable ? Math.max(0, Math.round((r.grossTotal.toNumber() - r.paidAmount.toNumber()) * 100) / 100) : 0,
    overdue: billable && isOverdue(kind, r.status as DocumentStatusValue, r.dueDate, now),
    eInvoice: !!r.leitwegId,
    // Nach einem Storno zählt die korrigierte Rechnung, nicht die stornierte
    convertedTo: r.derivedDocuments.find((d) => d.type === "INVOICE" && d.status !== "CANCELLED") ?? r.derivedDocuments.find((d) => d.type === "INVOICE") ?? r.corrections.find((d) => d.status !== "CANCELLED") ?? r.corrections[0] ?? null,
    cancelledBy: r.derivedDocuments.find((d) => d.type === "CANCELLATION") ?? null,
    cancels: type === "CANCELLATION" ? (r.sourceDocument?.number ?? null) : null,
    /** Angebote: braucht es eine Erinnerung? (gleiche Regel wie im Dashboard) */
    followUp: kind === "QUOTE" ? followUpState({ status: r.status, validUntil: r.validUntil, sentAt: r.dispatchedAt ?? r.sentAt, issueDate: r.issueDate, followedUpAt: r.followedUpAt }, now) : ({ due: false } as const),
    followedUpAt: r.followedUpAt?.toISOString() ?? null,
    rejectionReason: r.rejectionReason,
    /** Angebote: Optionen, nach denen „Angenommen“ fragt, und die schon beauftragten */
    options: kind === "QUOTE" ? optionSections(parseStructure(r.structure)).map((s) => ({ key: s.key, title: s.title || s.key })) : [],
    acceptedOptions: kind === "QUOTE" ? [...parseAcceptedOptions(r.acceptedOptions)] : [],
    /** Nächster Mahnschritt, damit der Knopf in der Liste so heißt wie auf der Rechnung */
    nextDunning: kind === "INVOICE" ? nextDunningLevel(r.dunningNotices.map((n) => n.level)) : null,
    /** Angebote: neuere Fassung, die dieses Angebot ersetzt (nur festgeschriebene zählen) */
    supersededBy: r.supersededBy && r.supersededBy.status !== "DRAFT" ? { id: r.supersededBy.id, number: r.supersededBy.number } : null,
    };
  });
}

export type DocumentListRow = Awaited<ReturnType<typeof listDocuments>>[number];

export async function getDocument(id: string) {
  const d = await db.document.findUnique({
    where: { id },
    include: {
      items: { orderBy: { position: "asc" } },
      sourceDocument: { select: { id: true, number: true, type: true, issueDate: true, structure: true } },
      corrects: { select: { id: true, number: true } },
      derivedDocuments: {
        select: { id: true, number: true, type: true, status: true, installmentKind: true, installmentNo: true, finalizedAt: true, issueDate: true, dueDate: true, netTotal: true, grossTotal: true, payments: { select: { amount: true } }, items: { select: { section: true, quantity: true, unitCode: true, lineNet: true } } },
      },
      payments: { orderBy: { paymentDate: "asc" } },
      dunningNotices: { orderBy: { issuedAt: "asc" } },
      project: { select: { id: true, name: true } },
    },
  });
  if (!d) return null;
  // Projekte des Kunden zum Zuordnen (ohne abgeschlossene, außer dem schon zugeordneten)
  const customerProjects = d.customerId
    ? await db.project.findMany({ where: { customerId: d.customerId, OR: [{ status: { not: "COMPLETED" } }, { id: d.projectId ?? "" }] }, select: { id: true, name: true }, orderBy: { name: "asc" } })
    : [];
  const revision = d.type === "QUOTE" ? await quoteRevisionInfo(d) : null;
  // Stornierte Rechnung: ihre Korrektur; ein neu gestellter Abschlag derselben Nummer zählt auch
  const reissued =
    (d.status === "CANCELLED" && d.type === "INVOICE" ? await latestCorrection(d.id) : null) ??
    (d.installmentKind && d.sourceDocumentId && d.status === "CANCELLED"
      ? await db.document.findFirst({ where: { sourceDocumentId: d.sourceDocumentId, type: "INVOICE", installmentKind: d.installmentKind, installmentNo: d.installmentNo, status: { not: "CANCELLED" } }, select: { id: true, number: true } })
      : null);
  const gross = d.grossTotal.toNumber();
  const paid = d.payments.reduce((s, p) => s + p.amount.toNumber(), 0);
  return {
    id: d.id,
    type: d.type as DocumentType,
    status: d.status as DocumentStatusValue,
    effectiveStatus: effectiveStatus(d.type, d.status as DocumentStatusValue, d.dueDate),
    number: d.number,
    /** Abschlags- oder Schlussrechnung aus einem Zahlungsplan */
    installment: !!d.installmentKind,
    reissued,
    /** Stornierte Rechnung, die diese Rechnung ersetzt */
    corrects: d.corrects,
    finalizedAt: d.finalizedAt?.toISOString() ?? null,
    smallBusiness: d.smallBusiness,
    paidAt: d.paidAt?.toISOString() ?? null,
    acceptedAt: d.acceptedAt?.toISOString() ?? null,
    /** Von Hand als versendet markiert */
    dispatchedAt: d.dispatchedAt?.toISOString() ?? null,
    undispatched: isUndispatched(d.status, d.finalizedAt, d.dispatchedAt),
    followUp: {
      at: d.followedUpAt?.toISOString() ?? null,
      count: d.followUpCount,
      state: d.type === "QUOTE" ? followUpState({ status: d.status, validUntil: d.validUntil, sentAt: d.dispatchedAt ?? d.sentAt, issueDate: d.issueDate, followedUpAt: d.followedUpAt }) : ({ due: false } as const),
    },
    /** Beauftragte Optionen (Kennungen) */
    acceptedOptions: [...parseAcceptedOptions(d.acceptedOptions)],
    rejection: d.rejectionReason ? { reason: d.rejectionReason, label: rejectionLabel(d.rejectionReason) ?? d.rejectionReason, note: d.rejectionNote } : null,
    updatedAt: d.updatedAt.toISOString(),
    gross,
    net: d.netTotal.toNumber(),
    paid: Math.round(paid * 100) / 100,
    open: Math.max(0, Math.round((gross - paid) * 100) / 100),
    overpaid: Math.max(0, Math.round((paid - gross) * 100) / 100),
    overdue: isOverdue(d.type, d.status as DocumentStatusValue, d.dueDate),
    payments: d.payments.map((p) => ({
      id: p.id,
      amount: p.amount.toNumber(),
      paymentDate: p.paymentDate.toISOString(),
      method: p.method,
      methodLabel: paymentMethodLabel(p.method),
      note: p.note,
      fromBank: !!p.bankTransactionId,
    })),
    draft: rowToDraft(d as unknown as DocumentRow),
    snapshot: { sellerIban: d.sellerIban, sellerBic: d.sellerBic, sellerAccountName: d.sellerAccountName },
    dunning: d.dunningNotices.map((n) => ({
      id: n.id,
      level: n.level as 1 | 2 | 3,
      issuedAt: toDateInput(n.issuedAt),
      createdAt: n.issuedAt.toISOString(),
      dueDate: toDateInput(n.dueDate),
      gross: n.invoiceGross.toNumber(),
      paid: n.paidAmount.toNumber(),
      open: n.openAmount.toNumber(),
      fee: n.fee.toNumber(),
      totalDue: n.totalDue.toNumber(),
    })),
    source: d.sourceDocument
      ? {
          id: d.sourceDocument.id,
          number: d.sourceDocument.number,
          type: d.sourceDocument.type,
          issueDate: toDateInput(d.sourceDocument.issueDate),
          /** Kennungen der Teile und Abschnitte: In der Rechnung sind sie für neue Abschnitte vergeben */
          sectionKeys: (parseStructure(d.sourceDocument.structure)?.parts ?? []).flatMap((p) => [p.key, ...p.sections.map((s) => s.key)]).filter(Boolean),
        }
      : null,
    project: d.project,
    customerProjects,
    cancelledBy: d.derivedDocuments.find((x) => x.type === "CANCELLATION") ?? null,
    legacy: d.legacy,
    createdVia: d.createdVia,
    /** Angebote: ältere und neuere Fassungen, Kandidaten zum nachträglichen Verknüpfen */
    revision,
    archive: {
      at: d.archivedAt?.toISOString() ?? null,
      pdfSha256: d.archivedPdfSha256,
      xmlSha256: d.archivedXmlSha256,
      /** Archivierte PDF ist eine ZUGFeRD-Rechnung (E-Rechnung eingebettet) */
      zugferd: d.archivedPdfZugferd,
    },
    derived: d.derivedDocuments.map(({ items: all, finalizedAt, issueDate, dueDate, netTotal, grossTotal, payments, ...x }) => {
      // Abschläge rechnen keine Abschnitte ab, die Abzugszeilen der Schlussrechnung auch nicht
      const items = x.installmentKind === "DOWN" ? [] : all.filter((i) => !(x.installmentKind === "FINAL" && !i.section && i.quantity.toNumber() < 0));
      return {
        ...x,
        finalized: !!finalizedAt,
        issueDate: toDateInput(issueDate),
        net: netTotal.toNumber(),
        gross: grossTotal.toNumber(),
        paid: Math.round(payments.reduce((s, p) => s + p.amount.toNumber(), 0) * 100) / 100,
        dueDate: dueDate ? toDateInput(dueDate) : null,
        status: x.status as DocumentStatusValue,
        effectiveStatus: effectiveStatus(x.type, x.status as DocumentStatusValue, dueDate),
        /** abgerechnete Abschnitte ("" = Positionen ohne Abschnitt) – für Teilrechnungen aus Angeboten */
        sections: [...new Set(items.map((i) => i.section ?? ""))],
        /** Positionen je Abschnitt: Abrechnungsstand (Stunden, Anteil der Pauschale) */
        lines: items.map((i) => ({ section: i.section ?? "", quantity: i.quantity.toNumber(), unitCode: i.unitCode, net: i.lineNet.toNumber() })),
      };
    }),
  };
}

export type DocumentDetail = NonNullable<Awaited<ReturnType<typeof getDocument>>>;

/** Alles, was der Editor zum Arbeiten braucht. */
export async function getEditorContext(kind: DocumentKind, excludeId?: string) {
  const [customers, templates, company, services, openTime, conditionBlocks, projects, billableReceipts] = await Promise.all([
    db.customer.findMany({ where: { archivedAt: null }, orderBy: [{ companyName: "asc" }, { contactName: "asc" }] }),
    listTemplates(),
    getCompanySettings(),
    db.serviceItem.findMany({ where: { archivedAt: null }, orderBy: [{ category: { sort: "asc", nulls: "last" } }, { title: "asc" }] }),
    db.timeEntry.groupBy({ by: ["customerId"], where: { billable: true, invoiced: false }, _sum: { durationMinutes: true } }),
    listConditionBlocks(),
    db.project.findMany({ where: { status: { not: "COMPLETED" } }, select: { id: true, name: true, customerId: true, color: true }, orderBy: { name: "asc" } }),
    kind === "INVOICE" ? listBillableReceipts(excludeId) : [],
  ]);
  const openMinutes = new Map(openTime.map((t) => [t.customerId, t._sum.durationMinutes ?? 0]));
  // Wochenlimit (Nebentätigkeit): Stunden aller anderen Rechnungen je Woche, der Editor addiert den Entwurf live
  const weeklyLimit = kind === "INVOICE" && company?.advancedFeatures && company?.weeklyHourLimit ? { limit: company.weeklyHourLimit, loads: await getBilledWeeklyLoads(excludeId) } : null;
  // Nummer für heute – steht sofort fest, ohne Kundenkürzel
  const numberTemplate = (kind === "INVOICE" ? company?.invoiceNumberTemplate : company?.quoteNumberTemplate) ?? DEFAULT_NUMBER_TEMPLATES[kind];
  const companyCode = company?.companyShortCode ?? suggestCompanyCode(company?.companyName);
  const nextNumber = await peekDocumentNumber(db, kind, numberTemplate, { company: companyCode, date: new Date() });
  // Kleinunternehmer: Zahlen für die Grenzprüfung beim Festschreiben
  const smallBusinessBasis = kind === "INVOICE" && company?.isSmallBusiness ? await getSmallBusinessBasis() : null;
  return {
    company,
    templates: templates.map((t) => ({ id: t.id, name: t.config.name, isDefault: t.isDefault, config: t.config })),
    /** Laufende und pausierte Projekte; der Editor zeigt nur die des gewählten Kunden */
    projects,
    /** Rechnungen: verbuchte Belege, die noch in keiner anderen Rechnung stehen */
    billableReceipts,
    customers: customers.map((c) => ({
      id: c.id,
      customerNumber: c.customerNumber,
      type: c.type,
      companyName: c.companyName,
      contactName: c.contactName,
      street: c.street,
      zip: c.zip,
      city: c.city,
      countryCode: c.countryCode,
      vatId: c.vatId,
      email: c.email,
      leitwegId: c.leitwegId,
      buyerReference: c.buyerReference,
      paymentTermDays: c.paymentTermDays,
      shortCode: c.shortCode,
      language: c.language === "EN" ? ("EN" as const) : ("DE" as const),
      addressForm: newAddressForm(c.addressForm),
      salutation: c.salutation,
      reverseCharge: c.reverseCharge,
      openMinutes: openMinutes.get(c.id) ?? 0,
    })),
    nextNumber,
    numberTemplate,
    companyCode,
    weeklyLimit,
    smallBusinessBasis,
    /** Erweiterte Funktionen (YAML-Import u. a.) eingeschaltet */
    advanced: !!company?.advancedFeatures,
    /** Textbausteine für die Konditionen */
    conditionBlocks,
    services: services.map((s) => ({ id: s.id, title: s.title, description: s.description, titleEn: s.titleEn, descriptionEn: s.descriptionEn, defaultRate: s.defaultRate.toNumber(), unit: s.unit, taxRate: s.taxRate.toNumber(), category: s.category })),
  };
}

export type EditorContext = Awaited<ReturnType<typeof getEditorContext>>;
export type EditorCustomer = EditorContext["customers"][number];
