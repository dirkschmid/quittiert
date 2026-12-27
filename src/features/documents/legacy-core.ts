import "server-only";
import { newAddressForm } from "@/lib/address-form";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { parseDecimal } from "@/lib/calc";
import { fromDateInput, todayInput } from "@/lib/dates";
import { checkLegacyPdf, validateLegacy, validateLegacyItems, type LegacyInput } from "@/lib/legacy-import";
import { writeArchiveFile } from "@/lib/server/document-archive";
import { syncPaymentStatus } from "@/features/payments/sync";
import { getCompanySettings } from "@/features/settings/queries";
import { saveDocument } from "./actions";
import { EMPTY_BUYER, newItem, type DocumentDraft } from "./types";

/**
 * Altbeleg anlegen: ein schon verschicktes, von Hand erstelltes Angebot oder eine Rechnung.
 *  – behält seine eigene Nummer (muss nur eindeutig sein), der App-Zähler bleibt unberührt
 *  – wird sofort festgeschrieben (GoBD-Trigger greifen) und als „Altbeleg“ gekennzeichnet
 *  – das Original-PDF wird mit SHA-256 archiviert und bei Abruf unverändert ausgeliefert
 *  – bezahlte Rechnungen bekommen die Zahlung zum angegebenen Datum
 * Korrekturen später wie bei jedem Beleg: Storno bzw. neue Rechnung.
 */
export async function createLegacyDocument(input: LegacyInput, pdf: Uint8Array): Promise<ActionResult<{ id: string; number: string }>> {
  const today = todayInput();
  const errors = validateLegacy(input, today);
  const pdfError = checkLegacyPdf(pdf);
  if (pdfError) errors.pdf = pdfError;
  const fieldErrors: Record<string, string[]> = {};
  for (const [k, v] of Object.entries({ ...errors, ...validateLegacyItems(input.items, input.type === "QUOTE") })) if (v) fieldErrors[k] = [v];
  if (Object.keys(fieldErrors).length)
    return { ok: false, message: "Da fehlt noch etwas. Schau dir die markierten Felder an.", fieldErrors };

  const number = input.number.trim();
  if (await db.document.findUnique({ where: { number }, select: { id: true } }))
    return { ok: false, message: `Die Nummer ${number} gibt es schon.`, fieldErrors: { number: ["Nummer ist bereits vergeben"] } };
  const customer = await db.customer.findUnique({ where: { id: input.customerId } });
  if (!customer) return { ok: false, message: "Kunde nicht gefunden", fieldErrors: { customerId: ["Kunde nicht gefunden"] } };

  const company = await getCompanySettings();
  const small = !!company?.isSmallBusiness;
  const isInvoice = input.type === "INVOICE";
  const templates = await db.documentTemplate.findMany({ select: { id: true, isDefault: true }, orderBy: { createdAt: "asc" } });
  const draft: DocumentDraft = {
    type: input.type,
    customerId: customer.id,
    buyer: {
      ...EMPTY_BUYER,
      name: customer.companyName ?? customer.contactName ?? "",
      contact: customer.companyName ? (customer.contactName ?? "") : "",
      street: customer.street ?? "",
      zip: customer.zip ?? "",
      city: customer.city ?? "",
      countryCode: customer.countryCode ?? "DE",
      vatId: customer.vatId ?? "",
      email: customer.email ?? "",
      customerNumber: customer.customerNumber,
    },
    templateId: templates.find((t) => t.isDefault)?.id ?? templates[0]?.id ?? null,
    issueDate: input.issueDate,
    serviceDateStart: isInvoice ? input.serviceDate : "",
    serviceDateEnd: "",
    dueDate: isInvoice ? input.dueDate : "",
    validUntil: isInvoice ? "" : input.dueDate,
    subject: input.subject.trim(),
    introText: "",
    closingText: "",
    items: input.items.map(({ taxRate, ...it }) => ({
      ...newItem(small ? "0" : taxRate),
      ...it,
      title: it.title.trim(),
      description: it.description.trim(),
      quantity: String(parseDecimal(it.quantity)),
      quantityMax: it.quantityMax.trim() ? String(parseDecimal(it.quantityMax)) : "",
      unitPrice: String(parseDecimal(it.unitPrice)),
    })),
    leitwegId: "",
    buyerReference: "",
    purchaseOrderReference: "",
    salesOrderReference: "",
    contractReference: "",
    paymentTermsText: "",
    paymentMeansCode: "58",
    paymentReference: "",
    taxExemptionReason: "",
    structure: null,
    language: customer.language === "EN" ? "EN" : "DE",
    addressForm: newAddressForm(customer.addressForm),
  };

  const saved = await saveDocument(null, draft);
  if (!saved.ok || !saved.data)
    return {
      ok: false,
      message: saved.ok ? "Speichern fehlgeschlagen" : saved.message,
      ...(saved.ok ? {} : { fieldErrors: saved.fieldErrors }),
    };
  const id = saved.data.id;

  try {
    const archived = await writeArchiveFile(Number(input.issueDate.slice(0, 4)), number, "pdf", pdf);
    await db.$transaction(async (tx) => {
      const now = new Date();
      const closed = input.status === "ACCEPTED" || input.status === "REJECTED";
      await tx.document.update({
        where: { id },
        data: {
          number,
          status: input.status === "PAID" ? "OPEN" : input.status,
          finalizedAt: now,
          legacy: true,
          smallBusiness: small,
          sentAt: fromDateInput(input.issueDate),
          dispatchedAt: fromDateInput(input.issueDate),
          acceptedAt: closed ? now : null,
          archivedAt: now,
          archivedPdfPath: archived.rel,
          archivedPdfSha256: archived.sha256,
          ...(isInvoice
            ? {
                paymentReference: number,
                ...(input.bankOnOriginal
                  ? {
                      sellerIban: company?.iban ?? null,
                      sellerBic: company?.bic ?? null,
                      sellerAccountName: company?.accountHolder ?? company?.companyName ?? null,
                    }
                  : {}),
              }
            : {}),
        },
      });
      if (input.status === "PAID") {
        const doc = await tx.document.findUniqueOrThrow({ where: { id }, select: { grossTotal: true } });
        await tx.payment.create({
          data: {
            documentId: id,
            amount: doc.grossTotal,
            paymentDate: fromDateInput(input.paidAt)!,
            method: "BANK_TRANSFER",
            note: "Altbeleg: bei Import als bezahlt erfasst",
          },
        });
        await syncPaymentStatus(tx, id);
      }
    });
  } catch (e) {
    await db.document.deleteMany({ where: { id, finalizedAt: null } }); // Entwurf nicht als Waise liegen lassen
    return { ok: false, message: e instanceof Error ? e.message : "Übernehmen fehlgeschlagen" };
  }
  return { ok: true, message: `${number} übernommen`, data: { id, number } };
}
