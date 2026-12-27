import { addDays, todayInput } from "@/lib/dates";
import type { EditorContext } from "./queries";
import { blockLine } from "@/features/conditions/blocks";
import { EMPTY_STRUCTURE, newPart, newSection } from "./structure";
import { type DocumentDraft, type DocumentKind, EMPTY_BUYER, newItem } from "./types";

export function newDraft(kind: DocumentKind, ctx: EditorContext): DocumentDraft {
  const today = todayInput();
  const c = ctx.company;
  const defaults = (ctx.conditionBlocks ?? []).filter((b) => b.defaultOn).map(blockLine);
  const structured = kind === "QUOTE" && !!c?.quoteStartStructured;
  return {
    type: kind,
    customerId: null,
    buyer: { ...EMPTY_BUYER },
    templateId: ctx.templates.find((t) => t.isDefault)?.id ?? ctx.templates[0]?.id ?? null,
    issueDate: today,
    serviceDateStart: kind === "INVOICE" ? today : "",
    serviceDateEnd: "",
    dueDate: kind === "INVOICE" ? addDays(today, c?.paymentTermDays ?? 14) : "",
    validUntil: kind === "QUOTE" ? addDays(today, c?.quoteValidityDays ?? 30) : "",
    subject: "",
    introText: "",
    closingText: "",
    items: [{ ...newItem(c?.isSmallBusiness ? "0" : "19"), section: structured ? "A1" : "" }],
    leitwegId: "",
    buyerReference: "",
    purchaseOrderReference: "",
    salesOrderReference: "",
    contractReference: "",
    paymentTermsText: "",
    paymentMeansCode: "58",
    paymentReference: "",
    taxExemptionReason: "",
    // Angebote starten mit den Bausteinen, die „bei neuen Angeboten“ dabei sind
    // Voreinstellung „gegliedert beginnen“: Teil A mit Abschnitt A1, die erste Position liegt darin
    structure:
      kind === "QUOTE" && (defaults.length || structured)
        ? { ...EMPTY_STRUCTURE, conditions: defaults, parts: structured ? [{ ...newPart("A"), sections: [newSection("A1")] }] : [] }
        : null,
    language: "DE",
    addressForm: "SIE",
  };
}
