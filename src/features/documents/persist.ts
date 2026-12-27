import { newAddressForm } from "@/lib/address-form";
import { db } from "@/lib/db";
import { type ActionResult, validationFailed } from "@/lib/action-result";
import { calculate } from "@/lib/calc";
import { fromDateInput } from "@/lib/dates";
import { dbFailure } from "@/lib/server/db-errors";
import { getCompanySettings } from "@/features/settings/queries";
import { enableEnglishOnUse } from "@/features/settings/english";
import { draftItemsToCalc } from "./mappers";
import { serializeStructure } from "./structure";
import { invoicesForReceipts } from "./receipt-billing";
import { documentDraftSchema } from "./schema";
import type { DocumentDraft } from "./types";

const nn = (v: string) => (v.trim() ? v.trim() : null);

/** Entwurf → Prisma-Daten inkl. serverseitig berechneter Summen (Client-Summen werden nie übernommen). */
async function toPersistence(d: DocumentDraft) {
  const company = await getCompanySettings();
  const items = draftItemsToCalc(d.items);
  const totals = calculate(items, { smallBusiness: company?.isSmallBusiness });
  // Ein Projekt gehört zu genau einem Kunden; passt es nicht (mehr), bleibt das Dokument ohne Projekt
  const projectId = d.projectId && d.customerId ? ((await db.project.findFirst({ where: { id: d.projectId, customerId: d.customerId }, select: { id: true } }))?.id ?? null) : null;
  return {
    data: {
      type: d.type,
      customerId: d.customerId,
      projectId,
      templateId: d.templateId,
      issueDate: fromDateInput(d.issueDate) ?? new Date(),
      serviceDateStart: fromDateInput(d.serviceDateStart),
      serviceDateEnd: fromDateInput(d.serviceDateEnd),
      dueDate: d.type === "INVOICE" ? fromDateInput(d.dueDate) : null,
      validUntil: d.type === "QUOTE" ? fromDateInput(d.validUntil) : null,
      subject: nn(d.subject),
      introText: nn(d.introText),
      closingText: nn(d.closingText),
      buyerName: nn(d.buyer.name),
      buyerContact: nn(d.buyer.contact),
      buyerStreet: nn(d.buyer.street),
      buyerZip: nn(d.buyer.zip),
      buyerCity: nn(d.buyer.city),
      buyerCountryCode: d.buyer.countryCode || "DE",
      buyerVatId: nn(d.buyer.vatId),
      buyerEmail: nn(d.buyer.email),
      buyerCustomerNumber: nn(d.buyer.customerNumber),
      leitwegId: nn(d.leitwegId.toUpperCase()),
      buyerReference: nn(d.buyerReference),
      purchaseOrderReference: nn(d.purchaseOrderReference),
      salesOrderReference: nn(d.salesOrderReference),
      contractReference: nn(d.contractReference),
      paymentTermsText: nn(d.paymentTermsText),
      paymentMeansCode: d.paymentMeansCode || "58",
      paymentReference: nn(d.paymentReference),
      taxExemptionReason: nn(d.taxExemptionReason),
      structure: serializeStructure(d.structure),
      language: d.language,
      addressForm: newAddressForm(d.addressForm),
      netTotal: totals.net,
      taxTotal: totals.tax,
      grossTotal: totals.gross,
    },
    items: items.map((it, i) => ({
      position: i + 1,
      articleNumber: nn(it.articleNumber),
      title: it.title.trim(),
      description: nn(it.description),
      quantity: it.quantity,
      unitCode: it.unitCode,
      unitPrice: it.unitPrice,
      discountPercent: it.discountPercent,
      taxRate: totals.lines[i].taxRate,
      taxCategory: totals.lines[i].taxCategory,
      lineNet: totals.lines[i].net,
      section: it.section || null,
      // Richtwerte und Spannen nur in Angeboten (Rechnungen lehnt das Schema mit Richtwerten ohnehin ab)
      estimate: d.type === "QUOTE" && it.estimate,
      quantityMax: d.type === "QUOTE" && it.quantityMax !== null && it.quantityMax > it.quantity ? it.quantityMax : null,
      receiptId: d.type === "INVOICE" ? it.receiptId : null,
    })),
  };
}

/**
 * Übernommene Zeiteinträge mit dem Dokument verknüpfen und als abgerechnet markieren.
 * Nur offene Einträge desselben Kunden werden verknüpft.
 */
async function linkTimeEntries(docId: string, customerId: string | null, ids: string[] | undefined) {
  if (!ids?.length || !customerId) return 0;
  const r = await db.timeEntry.updateMany({ where: { id: { in: ids }, customerId, invoiced: false }, data: { invoiced: true, invoiceId: docId } });
  return r.count;
}

/**
 * Entwurf prüfen und speichern (neu oder bestehend), ohne den Client-Router zu aktualisieren: Das übernimmt
 * saveDocument in der Server-Action. So können auch Route Handler (KI-Zugang per MCP) Entwürfe speichern.
 * `createdVia` merkt sich beim Anlegen, welcher KI-Zugang den Entwurf erstellt hat.
 */
export async function storeDocumentDraft(
  id: string | null,
  input: DocumentDraft,
  opts: { timeEntryIds?: string[]; createdVia?: string } = {},
): Promise<ActionResult<{ id: string }>> {
  const parsed = documentDraftSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  try {
    const r = await persistDraft(id, parsed.data as DocumentDraft, opts.timeEntryIds, opts.createdVia);
    if (r.ok) await enableEnglishOnUse(parsed.data.language);
    return r;
  } catch (e) {
    return dbFailure(e, "Speichern");
  }
}

async function persistDraft(id: string | null, draft: DocumentDraft, timeEntryIds: string[] | undefined, createdVia?: string): Promise<ActionResult<{ id: string }>> {
  const { data, items } = await toPersistence(draft);
  // Kein Beleg zweimal weiterberechnen, auch nicht über zwei gleichzeitig offene Entwürfe
  const [taken] = await invoicesForReceipts(items.flatMap((it) => it.receiptId ?? []), id);
  if (taken) {
    const title = items.find((it) => it.receiptId === taken.receiptId)?.title;
    return { ok: false, message: `Der Beleg zu „${title}“ steht schon in ${taken.number ? `Rechnung ${taken.number}` : `einem Rechnungsentwurf${taken.buyerName ? ` für ${taken.buyerName}` : ""}`}. Entferne die Position hier oder dort.` };
  }

  if (id) {
    const existing = await db.document.findUnique({ where: { id }, select: { status: true } });
    if (!existing) return { ok: false, message: "Dokument nicht gefunden" };
    if (existing.status !== "DRAFT")
      return { ok: false, message: "Festgeschriebene Dokumente können nicht mehr geändert werden (GoBD)." };
    await db.$transaction([
      db.documentItem.deleteMany({ where: { documentId: id } }),
      db.document.update({ where: { id }, data: { ...data, items: { create: items } } }),
    ]);
    await linkTimeEntries(id, data.customerId, timeEntryIds);
    return { ok: true, message: "Entwurf gespeichert", data: { id } };
  }

  const created = await db.document.create({ data: { ...data, status: "DRAFT", createdVia: createdVia ?? null, items: { create: items } } });
  await linkTimeEntries(created.id, data.customerId, timeEntryIds);
  return { ok: true, message: "Entwurf angelegt", data: { id: created.id } };
}
