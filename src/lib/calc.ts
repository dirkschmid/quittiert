import Decimal from "decimal.js";

/**
 * Belegrechnung nach EN 16931 – einzige Quelle für alle Beträge (Editor, Vorschau, PDF, XRechnung).
 *
 * Rundungsregeln (kaufmännisch, 2 Nachkommastellen):
 *   Positionsbetrag brutto vor Rabatt = round(Menge × Einzelpreis)
 *   Rabatt (BT-136)                   = round(Positionsbetrag × Rabatt% / 100)
 *   Positionsnetto (BT-131)           = Positionsbetrag − Rabatt
 *   Summe Positionen (BT-106)         = Σ BT-131
 *   USt je Kategorie+Satz (BT-117)    = round(Bemessungsgrundlage (BT-116) × Satz / 100)
 *   USt gesamt (BT-110)               = Σ BT-117
 *   Brutto (BT-112)                   = BT-109 + BT-110
 * Damit sind die Schematron-Regeln BR-CO-10, BR-CO-13, BR-CO-14, BR-CO-15 und BR-S-08 per Konstruktion erfüllt.
 *
 * Richtwerte (estimate, nur in Angeboten): Die Zeile wird berechnet und angezeigt, zählt aber nicht zu den Summen.
 */

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export type TaxCategory = "S" | "Z" | "E" | "AE" | "K" | "G" | "O";

export type CalcItem = {
  quantity: number | string;
  unitPrice: number | string;
  discountPercent?: number | string;
  taxRate: number | string;
  taxCategory?: TaxCategory | string;
  /** unverbindlicher Richtwert – nicht in den Summen */
  estimate?: boolean;
};

export type CalcLine = {
  gross: number; // Menge × Preis (vor Rabatt)
  discount: number; // Rabattbetrag
  net: number; // BT-131
  taxRate: number;
  taxCategory: TaxCategory;
  estimate: boolean;
};

export type TaxBreakdown = { category: TaxCategory; rate: number; base: number; tax: number };

export type CalcResult = {
  lines: CalcLine[];
  subtotal: number; // Σ gross
  discountTotal: number; // Σ discount
  net: number; // BT-106 = BT-109
  taxes: TaxBreakdown[];
  tax: number; // BT-110
  gross: number; // BT-112
};

const r2 = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

/** Robust gegen deutsche Eingaben: "1.234,56" → 1234.56, "12,5" → 12.5 */
export function parseDecimal(input: string | number | null | undefined): number {
  if (typeof input === "number") return Number.isFinite(input) ? input : 0;
  if (!input) return 0;
  let s = input.replace(/\s|€|%/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

const dec = (v: number | string | undefined) => new Decimal(parseDecimal(v ?? 0));

/** Standard-Steuerkategorie aus dem Satz ableiten (0 % → steuerbefreit, sofern nicht anders angegeben). */
export function defaultCategory(rate: number, smallBusiness = false): TaxCategory {
  if (smallBusiness) return "E";
  return rate > 0 ? "S" : "E";
}

export function calculate(items: CalcItem[], opts: { smallBusiness?: boolean } = {}): CalcResult {
  const lines: CalcLine[] = items.map((it) => {
    const gross = r2(dec(it.quantity).times(dec(it.unitPrice)));
    const discount = r2(gross.times(dec(it.discountPercent)).dividedBy(100));
    const rate = opts.smallBusiness ? 0 : parseDecimal(it.taxRate);
    // Kleinunternehmer: § 19 (E) – außer Reverse Charge (AE), die Steuer schuldet dann der Leistungsempfänger
    const category = (opts.smallBusiness ? (it.taxCategory === "AE" ? "AE" : "E") : (it.taxCategory as TaxCategory)) || defaultCategory(rate);
    return {
      gross: gross.toNumber(),
      discount: discount.toNumber(),
      net: gross.minus(discount).toNumber(),
      taxRate: rate,
      taxCategory: category,
      estimate: !!it.estimate,
    };
  });
  const binding = lines.filter((l) => !l.estimate);

  const groups = new Map<string, { category: TaxCategory; rate: number; base: Decimal }>();
  for (const l of binding) {
    const key = `${l.taxCategory}|${l.taxRate}`;
    const g = groups.get(key) ?? { category: l.taxCategory, rate: l.taxRate, base: new Decimal(0) };
    g.base = g.base.plus(l.net);
    groups.set(key, g);
  }
  const taxes = [...groups.values()]
    .map((g) => ({ category: g.category, rate: g.rate, base: g.base.toNumber(), tax: r2(g.base.times(g.rate).dividedBy(100)).toNumber() }))
    .sort((a, b) => b.rate - a.rate || a.category.localeCompare(b.category));

  const sum = (vals: number[]) => vals.reduce((s, v) => s.plus(v), new Decimal(0));
  const net = sum(binding.map((l) => l.net));
  const tax = sum(taxes.map((t) => t.tax));

  return {
    lines,
    subtotal: sum(binding.map((l) => l.gross)).toNumber(),
    discountTotal: sum(binding.map((l) => l.discount)).toNumber(),
    net: net.toNumber(),
    taxes,
    tax: tax.toNumber(),
    gross: net.plus(tax).toNumber(),
  };
}

/** Betrag für XML: immer 2 Nachkommastellen, Punkt als Dezimaltrenner. */
export const xmlAmount = (v: number) => new Decimal(v).toFixed(2);
/** Menge / Preis für XML: bis 4 Nachkommastellen, ohne überflüssige Nullen. */
export const xmlQuantity = (v: number) => new Decimal(v).toDecimalPlaces(4).toString();
