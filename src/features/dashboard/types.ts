import type { MonthClose } from "@/lib/month-close";
import type { TaxReserveSummary } from "@/lib/tax-reserve";
import type { ProjectWatch } from "@/features/documents/billing-watch";

export type MonthlyFigure = { month: string; label: string; income: number; expenses: number };

export type TodoId = "correction" | "overdue" | "inbox" | "clarify" | "bank" | "recurring" | "followup" | "downpayment" | "hours" | "backup" | "drafts" | "vat";

/** Ein Punkt im Block „Heute zu tun“. `tone` steuert Farbe von Icon und Betrag, nie die Reihenfolge. */
export type Todo = {
  id: TodoId;
  tone: "overdue" | "open" | "neutral";
  title: string;
  detail: string;
  amount: number | null;
  actionLabel: string;
  href: string;
};

export type DashboardData = {
  /** Die letzten 6 Monate, der laufende zuletzt */
  monthly: MonthlyFigure[];
  /**
   * Netto-Umsatz des laufenden Monats gegen den Vormonat. `prevNetToDate` ist der echte Netto-Umsatz des Vormonats
   * bis zum selben Tag (am Monatsletzten der ganze Vormonat), null in den ersten Tagen des Monats (kein Vergleich).
   */
  revenue: { label: string; net: number; prevMonthLabel: string; prevNet: number; prevNetToDate: number | null };
  /**
   * Verfügbares Netto im laufenden Jahr: EÜR-Überschuss minus berechnete Steuer-Rücklage minus der im Überschuss
   * enthaltenen Umsatzsteuer (vereinnahmte USt abzüglich gezahlter Vorsteuer, negativ = Vorsteuer-Überhang).
   * `reserve` ist 0 bei Satz 0 %, `vat` ist 0, wenn keine USt im Überschuss steckt.
   */
  available: { year: number; profit: number; reserve: number; reservePercent: number; vat: number; amount: number; smallBusiness: boolean };
  /** Für das Fenster „Rücklage“ (bereits Zurückgelegtes von Hand). null, wenn der Satz auf 0 steht. */
  taxReserve: { summary: TaxReserveSummary; year: number; monthLabel: string } | null;
  /** Monatsabschluss für den Vormonat (nur 1. bis 10.); reserveSheet = Rücklage des Vormonatsjahres zum Eintragen */
  /** Jahresabschluss: vom 1. Dezember bis Ende Juli, solange das Jahr nicht abgeschlossen ist */
  yearClose: { year: number; done: number; total: number } | null;
  monthClose: (MonthClose & { reserveSheet: { summary: TaxReserveSummary; year: number; monthLabel: string } | null }) | null;
  receivables: { total: number; count: number; overdueTotal: number; overdueCount: number; partialCount: number };
  /** Nur für Kleinunternehmer: Umsatz (vereinnahmt, netto) gegen die Grenzen 25.000 € (Vorjahr) und 100.000 € (laufendes Jahr) */
  smallBusinessLimits: { year: number; prior: { revenue: number; limit: number; state: "ok" | "warn" | "exceeded" }; current: { revenue: number; limit: number; state: "ok" | "warn" | "exceeded" } } | null;
  /** Abrechnungs-Wächter: laufende Angebote mit Aufwand-Kontingent */
  projects: ProjectWatch[];
  /** Nur echte To-dos, nach Dringlichkeit sortiert */
  todos: Todo[];
};
