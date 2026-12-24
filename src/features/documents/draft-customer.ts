import { swapBlockLanguage } from "@/features/conditions/blocks";
import { swapCatalogLanguage } from "@/features/services/catalog-language";
import { addDays } from "@/lib/dates";
import type { EditorContext, EditorCustomer } from "./queries";
import { swapReceiptLanguage } from "./receipt-lines";
import type { DocumentDraft } from "./types";

type Items = DocumentDraft["items"];

/** Reverse Charge an (alle Positionen 0 %, AE) oder zurück auf den üblichen Satz */
export const applyTaxMode = (items: Items, reverseCharge: boolean, smallBusiness: boolean): Items =>
  items.map((it) =>
    reverseCharge
      ? { ...it, taxRate: "0" as const, taxCategory: "AE" as const }
      : it.taxCategory === "AE"
        ? { ...it, taxRate: (smallBusiness ? "0" : "19") as Items[number]["taxRate"], taxCategory: (smallBusiness ? "E" : "S") as Items[number]["taxCategory"] }
        : it,
  );

/** Sprache wechseln: unveränderte Textbausteine in den Konditionen und Positionen aus dem Katalog tauschen die Sprache mit */
export function applyLanguage(d: DocumentDraft, language: DocumentDraft["language"], ctx: Pick<EditorContext, "services" | "billableReceipts" | "conditionBlocks">): DocumentDraft {
  if (d.language === language) return d;
  const items = swapReceiptLanguage(swapCatalogLanguage(d.items, ctx.services, d.language, language), ctx.billableReceipts, d.language, language);
  if (!d.structure?.conditions.length) return { ...d, language, items };
  return { ...d, language, items, structure: { ...d.structure, conditions: swapBlockLanguage(d.structure.conditions, ctx.conditionBlocks, language) } };
}

/** Kunde übernehmen: Anschrift, Zahlungsziel, Leitweg-ID, Sprache und Steuerart. Gilt für die Auswahl im Editor wie für „Rechnung schreiben“ am Kunden. */
export function applyCustomer(d: DocumentDraft, c: EditorCustomer, ctx: Pick<EditorContext, "company" | "projects" | "services" | "billableReceipts" | "conditionBlocks">): DocumentDraft {
  const terms = c.paymentTermDays ?? ctx.company?.paymentTermDays ?? 14;
  const translated = applyLanguage(d, c.language, ctx);
  // Reverse Charge vom Kunden übernehmen, oder zurücknehmen, wenn alle Positionen noch auf AE stehen
  const items =
    c.reverseCharge || translated.items.every((it) => it.taxCategory === "AE") ? applyTaxMode(translated.items, c.reverseCharge, !!ctx.company?.isSmallBusiness) : translated.items;
  return {
    ...translated,
    items,
    customerId: c.id,
    // Ein Projekt gehört zu einem Kunden: beim Kundenwechsel nur behalten, wenn es passt
    projectId: ctx.projects.find((p) => p.id === d.projectId)?.customerId === c.id ? d.projectId : null,
    buyer: {
      name: c.companyName ?? c.contactName ?? "",
      contact: c.type === "COMPANY" ? (c.contactName ?? "") : "",
      street: c.street ?? "",
      zip: c.zip ?? "",
      city: c.city ?? "",
      countryCode: c.countryCode,
      vatId: c.vatId ?? "",
      email: c.email ?? "",
      customerNumber: c.customerNumber,
    },
    leitwegId: c.leitwegId ?? "",
    buyerReference: c.leitwegId ? "" : (c.buyerReference ?? d.buyerReference),
    dueDate: d.type === "INVOICE" && d.issueDate ? addDays(d.issueDate, terms) : d.dueDate,
  };
}

/** Was beim Kunden außer der Anschrift noch mitkommt und auffallen soll */
export const customerNotes = (c: EditorCustomer): string[] => [
  ...(c.leitwegId ? ["Leitweg-ID übernommen: Die Rechnung wird als XRechnung vorbereitet"] : []),
  ...(c.reverseCharge ? ["EU Reverse Charge übernommen: 0 % USt., der Hinweis steht auf dem Dokument"] : []),
];
