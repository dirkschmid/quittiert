import { SMALL_BUSINESS_CURRENT_LIMIT, SMALL_BUSINESS_PRIOR_LIMIT, WARN_RATIO } from "./reports";

/**
 * Kleinunternehmer-Grenze beim Festschreiben (§ 19 Abs. 1 UStG, Fassung ab 2025).
 *
 * Vorsichtige Zählweise: bereits eingegangene Entgelte + offene, festgeschriebene Rechnungen des Jahres + diese
 * Rechnung (alles netto). So warnt die App, bevor eine große, noch unbezahlte Rechnung die Grenze reißt; der Monitor
 * in den Berichten zählt weiter nur Eingänge. Überschreitet der Umsatz 100.000 €, gilt die Regelbesteuerung schon
 * ab dem Umsatz, mit dem die Grenze überschritten wird. Lag das Vorjahr über 25.000 €, gibt es die Regelung im
 * ganzen laufenden Jahr nicht.
 */
export type SmallBusinessBasis = {
  /** Kalenderjahr, auf das sich die Zahlen beziehen */
  year: number;
  /** Eingegangene Entgelte des Jahres (netto) */
  received: number;
  /** Noch offene Beträge festgeschriebener Rechnungen des Jahres (netto) */
  open: number;
  /** Eingegangene Entgelte des Vorjahres (netto) */
  priorYear: number;
};

export type SmallBusinessForecast = {
  year: number;
  received: number;
  open: number;
  invoice: number;
  total: number;
  limit: number;
  priorYear: number;
  /** ok = still, near = ab 80 %, over = Grenze überschritten oder Vorjahr zu hoch */
  state: "ok" | "near" | "over";
  reason: "current" | "prior" | null;
};

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** null, wenn die Rechnung nicht im Jahr der Basis liegt (dann fehlen die passenden Zahlen). */
export function forecastSmallBusiness(basis: SmallBusinessBasis, invoiceNet: number, issueYear: number): SmallBusinessForecast | null {
  if (issueYear !== basis.year) return null;
  const invoice = r2(Math.max(0, invoiceNet));
  const total = r2(basis.received + basis.open + invoice);
  const base = { year: basis.year, received: r2(basis.received), open: r2(basis.open), invoice, total, limit: SMALL_BUSINESS_CURRENT_LIMIT, priorYear: r2(basis.priorYear) };
  if (basis.priorYear > SMALL_BUSINESS_PRIOR_LIMIT) return { ...base, state: "over", reason: "prior" };
  if (total > SMALL_BUSINESS_CURRENT_LIMIT) return { ...base, state: "over", reason: "current" };
  if (total >= SMALL_BUSINESS_CURRENT_LIMIT * WARN_RATIO) return { ...base, state: "near", reason: null };
  return { ...base, state: "ok", reason: null };
}
