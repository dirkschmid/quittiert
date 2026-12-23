import type { DocLang } from "@/lib/doc-i18n";
import { docDate } from "@/lib/doc-i18n";
import { type DraftItem, newItem } from "./types";

/** Verbuchter Beleg, der sich einem Kunden weiterberechnen lässt */
export type BillableReceipt = {
  id: string;
  supplierName: string | null;
  receiptNumber: string | null;
  /** YYYY-MM-DD oder "" */
  date: string;
  account: string | null;
  net: number;
  gross: number;
};

const TITLES: Record<string, { DE: string; EN: string }> = {
  "4673": { DE: "Fahrtkosten", EN: "Travel expenses" },
  "4670": { DE: "Reisekosten", EN: "Travel expenses" },
};

/** Netto, weil die Vorsteuer schon abgezogen ist; Kleinunternehmer ziehen keine ab und geben den Bruttobetrag weiter. */
export const rebillAmount = (r: Pick<BillableReceipt, "net" | "gross">, smallBusiness: boolean) => (smallBusiness ? r.gross : r.net);

const isFilled = (it: DraftItem) => !!(it.title.trim() || it.unitPrice.trim() || it.description.trim());

/**
 * Beleg als Rechnungsposition. Weiterberechnete Auslagen gehören zur eigenen Leistung und tragen deren Steuersatz,
 * nicht den des Belegs (Nebenleistung): der höchste Satz der vorhandenen Positionen, sonst der Standardsatz.
 */
export function receiptToItem(r: BillableReceipt, opts: { items: DraftItem[]; smallBusiness: boolean; reverseCharge: boolean; defaultRate?: number; language: DocLang }): DraftItem {
  const en = opts.language === "EN";
  const main = opts.items.filter(isFilled).sort((a, b) => Number(b.taxRate) - Number(a.taxRate))[0];
  const fallback = [19, 7, 0].includes(opts.defaultRate ?? 19) ? String(opts.defaultRate ?? 19) : "19";
  const tax: Pick<DraftItem, "taxRate" | "taxCategory"> = opts.smallBusiness
    ? { taxRate: "0", taxCategory: "E" }
    : opts.reverseCharge
      ? { taxRate: "0", taxCategory: "AE" }
      : main
        ? { taxRate: main.taxRate, taxCategory: main.taxCategory }
        : { taxRate: fallback, taxCategory: Number(fallback) > 0 ? "S" : "E" };
  const supplier = r.supplierName?.trim() && !/^Eigenbeleg/i.test(r.supplierName.trim()) ? r.supplierName.trim() : "";
  const proof = [en ? "receipt" : "Beleg", r.receiptNumber?.trim(), r.date && `${en ? "of" : "vom"} ${docDate(opts.language, r.date)}`].filter(Boolean).join(" ");
  const description = [supplier, r.receiptNumber?.trim() || r.date ? proof : ""].filter(Boolean).join(", ");
  return {
    ...newItem(tax.taxRate),
    ...tax,
    title: TITLES[r.account ?? ""]?.[opts.language] ?? (en ? "Expenses" : "Auslagen"),
    description: description.charAt(0).toUpperCase() + description.slice(1),
    unitPrice: rebillAmount(r, opts.smallBusiness).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    receiptId: r.id,
  };
}

/** Sprachwechsel: unveränderte Texte einer Beleg-Position in die neue Sprache übertragen */
export function swapReceiptLanguage(items: DraftItem[], receipts: BillableReceipt[], from: DocLang, to: DocLang): DraftItem[] {
  return items.map((it) => {
    const r = it.receiptId ? receipts.find((x) => x.id === it.receiptId) : undefined;
    if (!r) return it;
    const text = (language: DocLang) => receiptToItem(r, { items: [], smallBusiness: false, reverseCharge: false, language });
    const old = text(from);
    const next = text(to);
    return { ...it, title: it.title === old.title ? next.title : it.title, description: it.description === old.description ? next.description : it.description };
  });
}

/** Position anfügen; leere Platzhalterzeilen fallen weg, solange die Rechnung nicht gegliedert ist. */
export const addReceiptItem = (items: DraftItem[], item: DraftItem): DraftItem[] => [...items.filter((it) => isFilled(it) || it.section), item];
