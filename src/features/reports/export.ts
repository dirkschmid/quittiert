import "server-only";
import type { ReportLine } from "@/lib/reports";
import type { ReportsData } from "./queries";

/** Zeilen für CSV und PDF: [Bereich, Kennzahl/Zeile, Bezeichnung, Betrag]. */
export type ExportRow = { section: string; ref: string; label: string; amount: number | null; note?: string };

const lineRows = (section: string, lines: ReportLine[]): ExportRow[] =>
  lines.map((l) => ({ section, ref: l.ref ?? "", label: l.informational ? `  ${l.label} (nicht in der Summe)` : l.label, amount: l.amount, note: l.hint }));

export function exportRows(data: ReportsData, report: "ustva" | "euer"): { title: string; rows: ExportRow[] } {
  const p = data.period.label;
  if (report === "euer") {
    const s = data.statement;
    return {
      title: `Einnahmenüberschussrechnung ${p} (vorläufig)`,
      rows: [
        ...lineRows("Betriebseinnahmen", s.income),
        { section: "Betriebseinnahmen", ref: "", label: "Summe Betriebseinnahmen", amount: s.totalIncome },
        ...lineRows("Betriebsausgaben", s.expenses),
        { section: "Betriebsausgaben", ref: "", label: "Summe Betriebsausgaben", amount: s.totalExpenses },
        { section: "Ergebnis", ref: "", label: s.profit < 0 ? "Vorläufiger Verlust" : "Vorläufiger Gewinn", amount: s.profit },
        { section: "Ergebnis", ref: "", label: `Vorjahr (${data.prevStatement.period.label})`, amount: data.prevStatement.profit },
      ],
    };
  }
  if (data.profile.smallBusiness) {
    const m = data.monitor;
    return {
      title: `Kleinunternehmer (§ 19 UStG) · Umsatzgrenzen ${m.year}`,
      rows: [
        { section: "Umsatzgrenzen", ref: "§ 19 Abs. 1", label: `Vereinnahmte Entgelte ${m.year - 1} (Grenze 25.000 €)`, amount: m.priorYear.revenue },
        { section: "Umsatzgrenzen", ref: "§ 19 Abs. 1", label: `Vereinnahmte Entgelte ${m.year} (Grenze 100.000 €)`, amount: m.currentYear.revenue },
      ],
    };
  }
  const v = data.vat;
  return {
    title: `Umsatzsteuer-Voranmeldung ${p} (${v.method === "IST" ? "Ist" : "Soll"}-Versteuerung)`,
    rows: [
      ...v.lines.flatMap((l): ExportRow[] => [
        { section: "Umsatzsteuer-Voranmeldung", ref: l.ref ?? "", label: l.label, amount: l.amount },
        ...(l.tax !== undefined ? [{ section: "Umsatzsteuer-Voranmeldung", ref: "", label: `  Steuer zu ${l.ref}`, amount: l.tax }] : []),
      ]),
      { section: "Umsatzsteuer-Voranmeldung", ref: "Kz 83", label: v.payableLine.label, amount: v.payable },
    ],
  };
}

/** CSV für Excel (Semikolon, deutsches Dezimalkomma, BOM für Umlaute). */
export function toCsv(title: string, rows: ExportRow[], company: string): string {
  const esc = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const amount = (v: number | null) => (v === null ? "" : v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }));
  const lines = [
    [title],
    [company],
    [],
    ["Bereich", "Kennzahl/Zeile", "Bezeichnung", "Betrag (EUR)", "Hinweis"],
    ...rows.map((r) => [r.section, r.ref, r.label.trim(), amount(r.amount), r.note ?? ""]),
  ];
  return "﻿" + lines.map((l) => l.map((c) => esc(String(c))).join(";")).join("\r\n") + "\r\n";
}
