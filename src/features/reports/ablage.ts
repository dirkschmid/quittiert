import "server-only";
import { db } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { readReceiptFile } from "@/lib/server/receipt-storage";
import type { ZipEntry } from "@/lib/zip";
import { loadDocumentPdf, loadDocumentXml } from "@/features/documents/files";

/**
 * Ablage: ein Aufbau und ein Benennungsschema für alle Exporte mit Dateien (Steuer-Paket, DATEV mit Belegen).
 * Oben nach Art, darunter nach Zeit; jeder Dateiname beginnt mit dem Datum (Ordneransicht = chronologisch) und
 * enthält die Nummer, die auch im DATEV-Belegfeld steht. So findet man zu jeder Buchung dieselbe Datei.
 *
 *   01_Einnahmen/Rechnungen/   2026-11-28_MD-R-20261128-0034_Stadtverwaltung_1190,00EUR.pdf
 *   01_Einnahmen/Stornos/
 *   01_Einnahmen/XRechnung/    die XML-Dateien getrennt, damit die PDF-Liste lesbar bleibt
 *   02_Ausgaben/2026-01/       2026-01-14_Hetzner_R-4711_23,80EUR.pdf (je Monat ein Ordner)
 *   Übersicht.csv              jede Datei mit Datum, Art, Nummer, Partner, Betrag und Pfad
 */
export const FOLDERS = {
  invoices: "01_Einnahmen/Rechnungen",
  cancellations: "01_Einnahmen/Stornos",
  xrechnung: "01_Einnahmen/XRechnung",
  expenses: "02_Ausgaben",
  reports: "03_Auswertung",
} as const;

export const money = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const csvCell = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export const toCsvRows = (rows: string[][]) => "﻿" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n") + "\r\n";

/** Dateisicherer Namensteil: keine Pfad- oder Sonderzeichen, Leerraum als Unterstrich. */
export const safeName = (s: string, max = 60) =>
  s
    .normalize("NFC")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, max) || "unbekannt";

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/xml": "xml", "text/xml": "xml" };

/** Name ohne Endung: Datum_Nummer_Partner_BetragEUR (Teile ohne Wert fallen weg). */
export function fileBase(p: { date: string; number?: string | null; partner?: string | null; gross: number }) {
  return [p.date, p.number ? safeName(p.number, 40) : "", safeName(p.partner || "unbekannt", 40), `${money(p.gross)}EUR`].filter(Boolean).join("_");
}

/** Ordner eines Belegs: je Monat, ohne Datum in einem eigenen Ordner. */
export const expenseFolder = (date: string | null) => `${FOLDERS.expenses}/${date ? date.slice(0, 7) : "ohne-Datum"}`;

export type IndexRow = { date: string; kind: "Rechnung" | "Storno" | "XRechnung" | "Beleg"; number: string; partner: string; gross: number; path: string };

/** Sammelt Dateien eines Exports: eindeutige Pfade, Einträge fürs ZIP, Zeilen der Übersicht, Fehlendes. */
export function createFiling() {
  const used = new Set<string>();
  const entries: ZipEntry[] = [];
  const index: IndexRow[] = [];
  const missing: string[] = [];
  const unique = (p: string) => {
    let out = p;
    for (let n = 2; used.has(out); n++) out = p.replace(/(\.[^.]+)$/, `_${n}$1`);
    used.add(out);
    return out;
  };
  const add = (row: Omit<IndexRow, "path">, path: string, data: Uint8Array) => {
    const name = unique(path);
    entries.push({ name, data });
    index.push({ ...row, path: name });
    return name;
  };
  /** Übersicht.csv: eine Zeile je Datei, nach Datum */
  const overview = () => {
    const rows = [...index].sort((a, b) => a.date.localeCompare(b.date) || a.path.localeCompare(b.path));
    return toCsvRows([["Datum", "Art", "Nummer", "Geschäftspartner", "Brutto", "Datei"], ...rows.map((r) => [r.date, r.kind, r.number, r.partner, money(r.gross), r.path])]);
  };
  return { entries, index, missing, add, overview };
}
export type Filing = ReturnType<typeof createFiling>;

type Range = { gte: Date; lte: Date };

/** Festgeschriebene Rechnungen und Stornos mit Rechnungsdatum im Zeitraum: PDF und XRechnung aus dem Archiv. */
export async function fileIncome(filing: Filing, range: Range) {
  const docs = await db.document.findMany({
    where: { type: { in: ["INVOICE", "CANCELLATION"] }, finalizedAt: { not: null }, issueDate: range },
    orderBy: [{ issueDate: "asc" }, { number: "asc" }],
    select: { id: true, number: true, type: true, issueDate: true, buyerName: true, grossTotal: true, smallBusiness: true, paidAt: true, items: { select: { taxCategory: true, taxRate: true, lineNet: true } }, payments: { select: { paymentDate: true }, orderBy: { paymentDate: "desc" }, take: 1 } },
  });
  const files = new Map<string, string[]>();
  for (const d of docs) {
    const kind = d.type === "CANCELLATION" ? "Storno" : "Rechnung";
    const row = { date: toDateInput(d.issueDate), number: d.number ?? "", partner: d.buyerName ?? "", gross: d.grossTotal.toNumber() };
    const base = fileBase(row);
    const own: string[] = [];
    const pdf = await loadDocumentPdf(d.id);
    if (pdf.ok) own.push(filing.add({ ...row, kind }, `${kind === "Storno" ? FOLDERS.cancellations : FOLDERS.invoices}/${base}.pdf`, pdf.data));
    else filing.missing.push(`${d.number}: PDF nicht verfügbar (${pdf.error})`);
    const xml = await loadDocumentXml(d.id);
    if (xml.ok) own.push(filing.add({ ...row, kind: "XRechnung" }, `${FOLDERS.xrechnung}/${base}.xml`, xml.data));
    files.set(d.id, own);
  }
  return { docs, files };
}

/** Verbuchte Belege mit Belegdatum im Zeitraum, Originaldateien unverändert, je Monat ein Ordner. */
export async function fileExpenses(filing: Filing, range: Range) {
  const receipts = await db.receipt.findMany({
    where: { status: "BOOKED", receiptDate: range },
    orderBy: { receiptDate: "asc" },
    select: { id: true, receiptDate: true, supplierName: true, receiptNumber: true, netAmount: true, taxAmount: true, taxRate: true, grossAmount: true, skr03Account: true, paidAt: true, filePath: true, mimeType: true, fileName: true, einvoiceFormat: true },
  });
  const files = new Map<string, string>();
  for (const r of receipts) {
    const date = r.receiptDate ? toDateInput(r.receiptDate) : null;
    const row = { date: date ?? "", number: r.receiptNumber ?? "", partner: r.supplierName ?? "Lieferant", gross: r.grossAmount?.toNumber() ?? 0 };
    const label = `Beleg ${r.supplierName ?? r.fileName} vom ${date ?? "ohne Datum"}`;
    if (!r.filePath) {
      filing.missing.push(`${label}: ohne Datei erfasst`);
      continue;
    }
    const buf = await readReceiptFile(r.filePath).catch(() => null);
    if (!buf) {
      filing.missing.push(`${label}: Datei fehlt im Speicher`);
      continue;
    }
    const base = fileBase({ ...row, date: date ?? "ohne-Datum" });
    files.set(r.id, filing.add({ ...row, kind: "Beleg" }, `${expenseFolder(date)}/${base}.${EXT[r.mimeType] ?? "bin"}`, new Uint8Array(buf)));
  }
  return { receipts, files };
}
