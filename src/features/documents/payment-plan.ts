import { z } from "zod";

/**
 * Zahlungsplan eines Angebots: Abschläge (Prozent vom Angebot oder fester Betrag, netto), je mit Anlass und optional
 * einem Datum zur Erinnerung; der Rest kommt mit der Schlussrechnung. Steht in der Gliederung (`structure.paymentPlan`)
 * und ist damit Inhalt des Angebots (im PDF, nach dem Festschreiben unveränderlich). Client-sicher.
 *
 * Abschlagsrechnungen sind gewöhnliche Rechnungen über den Anteil. Die Schlussrechnung enthält alle Leistungen und
 * zieht jede gestellte Abschlagsrechnung als eigene Zeile ab (netto mit ihrem Steuersatz), so wie § 14 Abs. 5 UStG es
 * verlangt. Ihre Summen sind damit der Restbetrag; Berichte, Voranmeldung und DATEV zählen nichts doppelt.
 */
export const planRateSchema = z.object({
  /** Anlass, etwa „bei Auftrag“, „nach Freigabe des Konzepts“ */
  label: z.string().trim().max(120).default(""),
  kind: z.enum(["percent", "amount"]).default("percent"),
  /** Prozent (0 bis 100) oder Betrag netto in Euro */
  value: z.number().min(0).max(10_000_000).default(0),
  /** Optionales Datum (JJJJ-MM-TT): ab dann erinnert das Dashboard, „" = ohne */
  due: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""),
});

export const paymentPlanSchema = z.object({
  rates: z.array(planRateSchema).min(1).max(12),
  /** Anlass der Schlussrechnung, etwa „nach Abnahme“ */
  finalLabel: z.string().trim().max(120).default(""),
});

/** Eingabe beim Stellen eines Abschlags: frei gewählt oder aus dem Zahlungsplan vorbelegt */
export const downPaymentSchema = planRateSchema.omit({ due: true }).refine((r) => r.kind !== "percent" || r.value <= 100);
export type DownPaymentInput = z.infer<typeof downPaymentSchema>;

export type PlanRate = z.infer<typeof planRateSchema>;
export type PaymentPlan = z.infer<typeof paymentPlanSchema>;

export const newPlanRate = (label = ""): PlanRate => ({ label, kind: "percent", value: 0, due: "" });
export const DEFAULT_PLAN: PaymentPlan = { rates: [newPlanRate("bei Auftrag")], finalLabel: "nach Abnahme" };

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Netto-Betrag einer Rate bei gegebenem Angebotsnetto */
export const rateNet = (rate: Pick<PlanRate, "kind" | "value">, quoteNet: number) => r2(rate.kind === "percent" ? (quoteNet * rate.value) / 100 : rate.value);

/** Abschläge zusammen und der Rest für die Schlussrechnung */
export function planTotals(plan: PaymentPlan, quoteNet: number) {
  const rates = plan.rates.map((r) => rateNet(r, quoteNet));
  const down = r2(rates.reduce((s, n) => s + n, 0));
  return { rates, down, rest: r2(quoteNet - down) };
}

/** Prüfung im Editor: Die Abschläge lassen einen Rest für die Schlussrechnung. */
export function planProblem(plan: PaymentPlan | null | undefined, quoteNet: number): string | null {
  if (!plan) return null;
  if (plan.rates.some((r) => r.value <= 0)) return "Jeder Abschlag braucht einen Anteil oder Betrag.";
  const { rest } = planTotals(plan, quoteNet);
  if (rest <= 0) return "Die Abschläge sind so hoch wie das Angebot oder höher. Für die Schlussrechnung muss ein Rest bleiben.";
  return null;
}

/**
 * Zeilen für das Angebot (DE/EN): je Abschlag eine Zeile, dann die Schlussrechnung mit dem Rest.
 * „1. Abschlag: 30 % (3.600,00 € netto) bei Auftrag“ … „Schlussrechnung: Rest (4.800,00 € netto) nach Abnahme“.
 */
export function planLines(plan: PaymentPlan, quoteNet: number, money: (n: number) => string, lang: "DE" | "EN" = "DE"): string[] {
  const en = lang === "EN";
  const { rest } = planTotals(plan, quoteNet);
  const share = (r: PlanRate) => {
    const amount = money(rateNet(r, quoteNet));
    return r.kind === "percent" ? `${r.value.toLocaleString(en ? "en-GB" : "de-DE", { maximumFractionDigits: 2 })} % (${amount} ${en ? "net" : "netto"})` : `${amount} ${en ? "net" : "netto"}`;
  };
  return [
    ...plan.rates.map((r, i) => [`${en ? `Instalment ${i + 1}` : `${i + 1}. Abschlag`}: ${share(r)}`, r.label].filter(Boolean).join(" ")),
    [`${en ? "Final invoice: remainder" : "Schlussrechnung: Rest"} (${money(rest)} ${en ? "net" : "netto"})`, plan.finalLabel].filter(Boolean).join(" "),
  ];
}

/**
 * Stand der Abschläge: „2 von 3 Abschlägen gestellt“ (festgeschriebene Abschlagsrechnungen), dazu weitere außerhalb
 * des Plans („, 1 weiterer“); ohne Zahlungsplan „2 Abschläge gestellt“, am Ende „Schlussrechnung gestellt“. Gleich im Angebot und auf der Projektseite. `due`: Abschläge, deren Datum erreicht ist und zu denen es
 * noch keine Rechnung gibt (auch keinen Entwurf).
 */
export function planStatus(plan: PaymentPlan | null, invoices: { installmentKind: string | null; installmentNo: number | null; finalized: boolean }[], today: string) {
  const planned = plan?.rates.length ?? 0;
  const issued = invoices.filter((x) => x.installmentKind === "DOWN" && x.finalized);
  const inPlan = issued.filter((x) => x.installmentNo && x.installmentNo <= planned).length;
  const extra = issued.length - inPlan;
  const final = invoices.some((x) => x.installmentKind === "FINAL" && x.finalized);
  const exists = new Set(invoices.filter((x) => x.installmentKind === "DOWN").map((x) => x.installmentNo));
  const due = final || !plan ? 0 : plan.rates.filter((r, i) => r.due && r.due <= today && !exists.has(i + 1)).length;
  const text = final
    ? "Schlussrechnung gestellt"
    : plan
      ? `${inPlan} von ${planned} ${planned === 1 ? "Abschlag" : "Abschlägen"} gestellt${extra ? `, ${extra} ${extra === 1 ? "weiterer" : "weitere"}` : ""}`
      : `${extra} ${extra === 1 ? "Abschlag" : "Abschläge"} gestellt`;
  return { text, due, done: final };
}
