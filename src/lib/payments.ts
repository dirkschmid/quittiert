import Decimal from "decimal.js";

/**
 * Zahlungsstatus einer Rechnung – ausschließlich aus den Zahlungen abgeleitet.
 *   Σ Zahlungen ≥ Brutto  → PAID (bezahlt am = Datum der Zahlung, mit der die Summe erreicht wurde)
 *   0 < Σ < Brutto       → PARTIALLY_PAID
 *   Σ = 0                → OPEN
 * Cent-genau mit decimal.js, damit 0,1 + 0,2 nicht zu „Teilbezahlt“ führt.
 */

export type PaymentLike = { amount: number | string | { toString(): string }; paymentDate: Date | string };

export type PaymentState = {
  paid: number;
  open: number; // nie negativ
  overpaid: number; // > 0 bei Überzahlung
  status: "OPEN" | "PARTIALLY_PAID" | "PAID";
  paidAt: Date | null;
  progress: number; // 0..1
};

export function paymentState(gross: number | string | { toString(): string }, payments: PaymentLike[]): PaymentState {
  const total = new Decimal(gross.toString());
  const sorted = [...payments].sort((a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime());
  let sum = new Decimal(0);
  let paidAt: Date | null = null;
  for (const p of sorted) {
    sum = sum.plus(p.amount.toString());
    if (!paidAt && total.gt(0) && sum.gte(total)) paidAt = new Date(p.paymentDate);
  }
  const open = Decimal.max(total.minus(sum), 0);
  const overpaid = Decimal.max(sum.minus(total), 0);
  const status = sum.lte(0) ? "OPEN" : sum.gte(total) ? "PAID" : "PARTIALLY_PAID";
  return {
    paid: sum.toDecimalPlaces(2).toNumber(),
    open: open.toDecimalPlaces(2).toNumber(),
    overpaid: overpaid.toDecimalPlaces(2).toNumber(),
    status,
    paidAt,
    progress: total.gt(0) ? Math.min(1, sum.div(total).toNumber()) : 0,
  };
}

export const PAYMENT_METHODS = [
  { value: "BANK_TRANSFER", label: "Überweisung" },
  { value: "DIRECT_DEBIT", label: "Lastschrift" },
  { value: "CASH", label: "Bar" },
  { value: "PAYPAL", label: "PayPal" },
  { value: "CARD", label: "Karte" },
  { value: "OTHER", label: "Sonstige" },
] as const;

export type PaymentMethodValue = (typeof PAYMENT_METHODS)[number]["value"];

export const paymentMethodLabel = (m: string) => PAYMENT_METHODS.find((x) => x.value === m)?.label ?? m;
