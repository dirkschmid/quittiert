import { calculate, parseDecimal, type TaxCategory } from "@/lib/calc";
import { isValidVatId } from "@/lib/validation";
import { planProblem } from "./payment-plan";
import { draftItemsToCalc } from "./mappers";
import type { DocumentDraft } from "./types";

/**
 * Was ein Dokument vor dem Festschreiben enthalten muss.
 *
 * Rechnungen: Pflichtangaben nach § 14 Abs. 4 UStG, Sonderfälle nach § 14a UStG,
 * Erleichterungen für Kleinbetragsrechnungen bis 250 € brutto nach § 33 UStDV.
 * Angebote: keine gesetzlichen Pflichtangaben, nur was ein verständliches Angebot braucht.
 *
 * Client-sicher (keine Server-Imports), damit Editor und Server dieselben Regeln nutzen.
 */

export type SellerFacts = {
  companyName: string | null;
  street: string | null;
  zip: string | null;
  city: string | null;
  vatId: string | null;
  taxNumber: string | null;
  isSmallBusiness: boolean;
} | null;

export type Requirement = {
  /** Feld im Editor (für die Markierung) bzw. "settings", wenn es in den Einstellungen fehlt */
  field: "seller" | "buyer" | "items" | "serviceDateStart" | "serviceDateEnd" | "dueDate" | "validUntil" | "taxExemptionReason" | "total";
  message: string;
  /** Rechtsgrundlage, falls es eine gibt */
  ref?: string;
};

/** § 33 UStDV: Rechnungen bis 250 € brutto brauchen weniger Angaben. */
export const SMALL_INVOICE_LIMIT = 250;

const filled = (v: string | null | undefined) => !!v?.trim();

export function finalizeRequirements(d: DocumentDraft, seller: SellerFacts): Requirement[] {
  const out: Requirement[] = [];
  const add = (field: Requirement["field"], message: string, ref?: string) => out.push({ field, message, ref });
  const isInvoice = d.type === "INVOICE";
  const smallBusiness = !!seller?.isSmallBusiness;
  const calc = calculate(draftItemsToCalc(d.items), { smallBusiness });
  const smallInvoice = isInvoice && calc.gross > 0 && calc.gross <= SMALL_INVOICE_LIMIT;
  const categories = new Set<TaxCategory>(calc.lines.map((l) => l.taxCategory));

  // ── Aussteller (Einstellungen) ──
  if (!seller) add("seller", "Hinterlege zuerst deine Firmendaten in den Einstellungen.");
  else {
    if (!filled(seller.companyName) || !filled(seller.street) || !filled(seller.zip) || !filled(seller.city))
      add("seller", "Name und vollständige Anschrift deines Unternehmens fehlen in den Einstellungen.", isInvoice ? "§ 14 Abs. 4 Nr. 1 UStG" : undefined);
    if (isInvoice && !smallInvoice && !filled(seller.vatId) && !filled(seller.taxNumber))
      add("seller", "Steuernummer oder USt-IdNr. fehlt in den Einstellungen. Das gilt auch für Kleinunternehmer.", "§ 14 Abs. 4 Nr. 2 UStG");
  }

  // ── Empfänger ──
  if (!filled(d.buyer.name)) add("buyer", isInvoice ? "Wer bekommt die Rechnung? Empfänger fehlt." : "Wer bekommt das Angebot? Empfänger fehlt.", isInvoice ? "§ 14 Abs. 4 Nr. 1 UStG" : undefined);
  if (isInvoice && !smallInvoice && !(filled(d.buyer.street) && filled(d.buyer.zip) && filled(d.buyer.city)))
    add("buyer", "Vollständige Anschrift des Empfängers fehlt (Straße, PLZ, Ort).", "§ 14 Abs. 4 Nr. 1 UStG");

  // ── Zahlungsplan (Angebot): Abschläge brauchen Anteile und lassen einen Rest für die Schlussrechnung ──
  const plan = d.type === "QUOTE" ? planProblem(d.structure?.paymentPlan, calc.net) : null;
  if (plan) add("items", `Zahlungsplan: ${plan}`);

  // ── Positionen ──
  if (d.items.length === 0) add("items", "Mindestens eine Position erforderlich.", isInvoice ? "§ 14 Abs. 4 Nr. 5 UStG" : undefined);
  d.items.forEach((it, i) => {
    if (!filled(it.title)) add("items", `Position ${i + 1}: Bezeichnung der Leistung fehlt.`, isInvoice ? "§ 14 Abs. 4 Nr. 5 UStG" : undefined);
    if (parseDecimal(it.quantity) === 0) add("items", `Position ${i + 1}: Menge fehlt.`, isInvoice ? "§ 14 Abs. 4 Nr. 5 UStG" : undefined);
  });

  if (isInvoice) {
    // ── Leistungszeitpunkt ──
    if (!smallInvoice && !d.serviceDateStart)
      add("serviceDateStart", "Leistungsdatum oder -zeitraum fehlt. Auch wenn es dem Rechnungsdatum entspricht, muss es angegeben sein.", "§ 14 Abs. 4 Nr. 6 UStG");
    if (!d.dueDate) add("dueDate", "Fälligkeitsdatum fehlt.");

    // ── Betrag ──
    if (calc.gross <= 0) add("total", "Der Rechnungsbetrag muss größer als 0 € sein. Für Korrekturen erstellst du eine Stornorechnung.");

    // ── Steuer ──
    if (!smallBusiness && categories.has("E") && !filled(d.taxExemptionReason))
      add("taxExemptionReason", "Steuerfreie Positionen brauchen einen Hinweis auf die Steuerbefreiung, z. B. „Steuerfrei nach § 4 Nr. 21 UStG“.", "§ 14 Abs. 4 Nr. 8 UStG");
    // Reverse Charge gilt auch für Kleinunternehmer: Beide USt-IdNrn. müssen auf der Rechnung stehen
    if (categories.has("AE") || categories.has("K")) {
      if (!d.buyer.vatId.trim() || !isValidVatId(d.buyer.vatId))
        add("buyer", categories.has("K") ? "Innergemeinschaftliche Lieferung: USt-IdNr. des Empfängers fehlt." : "Reverse Charge: USt-IdNr. des Empfängers fehlt.", "§ 14a Abs. 1 und 3 UStG");
      if (!filled(seller?.vatId))
        add("seller", "Reverse Charge und innergemeinschaftliche Lieferungen brauchen deine USt-IdNr. Eine Steuernummer reicht hier nicht. Auch Kleinunternehmer bekommen sie beim Bundeszentralamt für Steuern.", "§ 14a Abs. 1 und 3 UStG");
    }
  }
  return out;
}

/** Für ActionResult.fieldErrors: Meldungen je Feld, mit Rechtsgrundlage in Klammern. */
export function requirementsToFieldErrors(reqs: Requirement[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const r of reqs) (out[r.field] ??= []).push(r.ref ? `${r.message} (${r.ref})` : r.message);
  return out;
}
