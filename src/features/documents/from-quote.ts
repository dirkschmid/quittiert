import { newAddressForm } from "@/lib/address-form";
import type { Document } from "@/generated/prisma/client";

/**
 * Kopf einer Rechnung, die aus einem Angebot entsteht (Teil-, Abschlags- oder Schlussrechnung): Kunde, Projekt,
 * Vorlage, Empfänger und Bezüge. Positionen, Summen, Betreff und Daten setzt der Aufrufer.
 */
export function invoiceHeadFromQuote(quote: Document) {
  return {
    type: "INVOICE" as const,
    status: "DRAFT" as const,
    customerId: quote.customerId,
    // Rechnungen gehören zum Projekt des Angebots
    projectId: quote.projectId,
    templateId: quote.templateId,
    buyerName: quote.buyerName,
    buyerContact: quote.buyerContact,
    buyerStreet: quote.buyerStreet,
    buyerZip: quote.buyerZip,
    buyerCity: quote.buyerCity,
    buyerCountryCode: quote.buyerCountryCode,
    buyerVatId: quote.buyerVatId,
    buyerEmail: quote.buyerEmail,
    buyerCustomerNumber: quote.buyerCustomerNumber,
    leitwegId: quote.leitwegId,
    buyerReference: quote.buyerReference,
    purchaseOrderReference: quote.purchaseOrderReference,
    salesOrderReference: quote.number, // BT-14: Bezug zum Angebot
    contractReference: quote.contractReference,
    taxExemptionReason: quote.taxExemptionReason,
    language: quote.language,
    addressForm: newAddressForm(quote.addressForm),
    sourceDocumentId: quote.id,
  };
}
