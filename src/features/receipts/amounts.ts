import { parseDecimal } from "@/lib/calc";
import { hasForeignEuVatId, REVERSE_CHARGE } from "@/lib/receipt-hints";
import { fmtAmount } from "./mappers";
import type { ReceiptDraft, TaxRateOption } from "./types";

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Netto und Steuer aus Brutto und Satz (Beträge als deutsche Strings) */
export function splitGross(grossStr: string, rate: number): Pick<ReceiptDraft, "netAmount" | "taxAmount"> {
  if (!grossStr) return { netAmount: "", taxAmount: "" };
  const gross = parseDecimal(grossStr);
  const net = r2(gross / (1 + rate / 100));
  return { netAmount: fmtAmount(net), taxAmount: fmtAmount(r2(gross - net)) };
}

/**
 * Offener Beleg mit Vermerk „Reverse Charge“: Ohne erkannte Steuer gilt 0 %, und bei einer USt-IdNr. aus der EU ist der
 * Sitz des Anbieters schon vorgewählt. Beides bleibt änderbar.
 */
export function suggestReverseCharge(d: ReceiptDraft, text: string): ReceiptDraft {
  if (d.reverseCharge || !REVERSE_CHARGE.test(text) || parseDecimal(d.taxAmount) !== 0 || d.taxRate === "mixed") return d;
  return { ...d, taxRate: "0", netAmount: d.grossAmount, taxAmount: d.grossAmount ? fmtAmount(0) : "", reverseCharge: hasForeignEuVatId(text) ? "EU" : "" };
}

/** Kleinunternehmer mit mehreren Steuersätzen: auf den Satz mit dem größten Netto zurück, die Aufteilung zählt für sie nicht */
export function singleRate(d: ReceiptDraft): TaxRateOption {
  if (d.taxRate !== "mixed") return d.taxRate;
  const main = [...d.taxLines].sort((a, b) => parseDecimal(b.net) - parseDecimal(a.net))[0]?.rate;
  return main === 7 ? "7" : main === 0 ? "0" : "19";
}

/**
 * Erkannte Beträge eines offenen Belegs so ergänzen, dass Verbuchen möglich ist. Die Texterkennung findet oft nur das
 * Brutto oder ein Netto ohne Versandkosten.
 *  - Kleinunternehmer sehen Netto und Steuer nicht, für sie zählt nur Brutto: bei jeder Abweichung neu aufteilen.
 *  - Mit Umsatzsteuer nur, wenn Netto und Steuer ganz fehlen; `assumedRate` sagt, dass der Satz nicht vom Beleg kommt.
 *    Widersprüchliche Werte bleiben stehen, das Formular zeigt die Differenz (es geht um den Vorsteuerabzug).
 */
export function settleAmounts(d: ReceiptDraft, smallBusiness: boolean): { draft: ReceiptDraft; assumedRate: boolean } {
  const same = { draft: d, assumedRate: false };
  if (!d.grossAmount) return same;
  const off = Math.abs(r2(parseDecimal(d.netAmount) + parseDecimal(d.taxAmount) - parseDecimal(d.grossAmount))) > 0.01;
  if (!off) return same;
  if (smallBusiness) {
    const taxRate = singleRate(d);
    return { draft: { ...d, taxRate, taxLines: [], ...splitGross(d.grossAmount, Number(taxRate)) }, assumedRate: false };
  }
  if (d.netAmount || d.taxAmount || d.taxRate === "mixed") return same;
  return { draft: { ...d, ...splitGross(d.grossAmount, Number(d.taxRate)) }, assumedRate: true };
}
