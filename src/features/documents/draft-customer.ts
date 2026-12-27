import { addressLine, swapBlockLanguage } from "@/features/conditions/blocks";
import { swapCatalogLanguage } from "@/features/services/catalog-language";
import { asAddressForm, customerSalutation, salutationFor, type AddressForm } from "@/lib/address-form";
import { addDays } from "@/lib/dates";
import type { EditorContext, EditorCustomer } from "./queries";
import { swapReceiptLanguage } from "./receipt-lines";
import { EMPTY_STRUCTURE, isEmptyStructure } from "./structure";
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

/** Eine Anrede, die aus dem Namen entstanden ist, in Sprache und Ansprache des Dokuments; Selbstgeschriebenes bleibt */
function swapSalutation(d: DocumentDraft, language: DocumentDraft["language"], form: AddressForm): string {
  const own = d.structure?.salutation ?? "";
  const name = [d.buyer.name, d.buyer.contact].find((n) => n && own === salutationFor(n, d.language, asAddressForm(d.addressForm)));
  return name ? salutationFor(name, language, form) : own;
}

/** Sprache wechseln: unveränderte Textbausteine in den Konditionen und Positionen aus dem Katalog tauschen die Sprache mit */
export function applyLanguage(d: DocumentDraft, language: DocumentDraft["language"], ctx: Pick<EditorContext, "services" | "billableReceipts" | "conditionBlocks">): DocumentDraft {
  if (d.language === language) return d;
  const items = swapReceiptLanguage(swapCatalogLanguage(d.items, ctx.services, d.language, language), ctx.billableReceipts, d.language, language);
  if (!d.structure) return { ...d, language, items };
  return { ...d, language, items, structure: { ...d.structure, salutation: swapSalutation(d, language, d.addressForm), conditions: swapBlockLanguage(d.structure.conditions, ctx.conditionBlocks, language).map((l) => addressLine(l, d.addressForm === "DU")) } };
}

const withSalutation = (d: DocumentDraft, salutation: string): DocumentDraft => {
  const structure = { ...(d.structure ?? EMPTY_STRUCTURE), salutation };
  return { ...d, structure: d.structure || !isEmptyStructure(structure) ? structure : null };
};

/** Per Sie oder Du: unveränderte Textbausteine wechseln mit, ebenso eine Anrede, die aus dem Namen entstanden ist */
export function applyAddressForm(d: DocumentDraft, addressForm: AddressForm): DocumentDraft {
  if (d.addressForm === addressForm || !d.structure) return { ...d, addressForm };
  return {
    ...d,
    addressForm,
    structure: { ...d.structure, salutation: swapSalutation(d, d.language, addressForm), conditions: d.structure.conditions.map((l) => addressLine(l, addressForm === "DU")) },
  };
}

/** Kunde übernehmen: Anschrift, Zahlungsziel, Leitweg-ID, Sprache, Ansprache und Steuerart. Gilt für die Auswahl im Editor wie für „Rechnung schreiben“ am Kunden. */
export function applyCustomer(d: DocumentDraft, c: EditorCustomer, ctx: Pick<EditorContext, "company" | "projects" | "services" | "billableReceipts" | "conditionBlocks">): DocumentDraft {
  const terms = c.paymentTermDays ?? ctx.company?.paymentTermDays ?? 14;
  const addressed = applyAddressForm(applyLanguage(d, c.language, ctx), c.addressForm);
  // Die Anrede gehört zum Kunden. Selbst Geschriebenes bleibt, solange es keinem anderen Kunden galt
  const keep = !!d.structure?.salutation.trim() && (!d.customerId || d.customerId === c.id);
  const translated = keep ? addressed : withSalutation(addressed, customerSalutation(c, c.language));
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
