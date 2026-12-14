import { formatDate } from "@/lib/format";
import type { ProjectQuote } from "./project-quotes";

/**
 * Projektstand für den Kunden: je Abschnitt eines verbindlichen Angebots angeboten, erfasst und was noch offen ist
 * (Stufe 3). Keine Rechnung und kein Dokument mit Nummer, nur ein Zwischenstand als Text für die Mail oder als PDF.
 * Kundentext, daher neutral formuliert und ohne Fachbegriffe der App.
 */
export type StatusRow = { key: string; title: string; unit: "h" | "Tage"; offered: number; tracked: number; rest: number; billed: number };
export type StatusReport = { project: string; customer: string; date: string; quotes: { number: string; date: string; rows: StatusRow[] }[]; total: { offered: number; tracked: number; rest: number } };

const r2 = (n: number) => Math.round(n * 100) / 100;
const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 2 });

export function buildStatusReport(input: { project: string; customer: string; date: string; quotes: ProjectQuote[] }): StatusReport {
  const quotes = input.quotes
    .filter((q) => q.binding && q.sections.length > 0)
    .map((q) => ({
      number: q.number ?? "Angebot",
      date: q.issueDate,
      rows: q.sections.map((s) => ({ key: s.key, title: s.option ? `${s.title} (Option, beauftragt)` : s.estimate ? `${s.title} (Richtwert)` : s.title, unit: s.unit === "DAY" ? ("Tage" as const) : ("h" as const), offered: s.planned, tracked: s.tracked, rest: r2(s.planned - s.tracked), billed: s.billed })),
    }));
  // Summe in Stunden (Tage × 8), damit Stunden- und Tagesabschnitte zusammen zählen
  const hours = (r: StatusRow, v: number) => (r.unit === "Tage" ? v * 8 : v);
  const rows = quotes.flatMap((q) => q.rows);
  const total = {
    offered: r2(rows.reduce((s, r) => s + hours(r, r.offered), 0)),
    tracked: r2(rows.reduce((s, r) => s + hours(r, r.tracked), 0)),
    rest: 0,
  };
  total.rest = r2(total.offered - total.tracked);
  return { project: input.project, customer: input.customer, date: input.date, quotes, total };
}

/** „noch 2 h“ oder „3 h mehr als angeboten“ */
export const restText = (rest: number, unit: string) => (rest >= 0 ? `noch ${num(rest)} ${unit}` : `${num(-rest)} ${unit} mehr als angeboten`);

/** Als Text zum Einfügen in eine Mail: eine Zeile je Abschnitt, ohne Tabellen, die in Mailprogrammen verrutschen. */
export function statusText(r: StatusReport): string {
  const out = [`Projektstand ${r.project}`, `Stand ${formatDate(r.date)}`, ""];
  for (const q of r.quotes) {
    out.push(`Angebot ${q.number} vom ${formatDate(q.date)}`);
    for (const row of q.rows) out.push(`${row.key} ${row.title}: ${num(row.offered)} ${row.unit} angeboten, ${num(row.tracked)} ${row.unit} erfasst, ${restText(row.rest, row.unit)}`);
    out.push("");
  }
  out.push(`Insgesamt: ${num(r.total.offered)} h angeboten, ${num(r.total.tracked)} h erfasst, ${restText(r.total.rest, "h")}`);
  out.push("Tage sind mit 8 Stunden gerechnet. Erfasst heißt geleistet, nicht unbedingt schon abgerechnet.");
  return out.join("\n");
}
