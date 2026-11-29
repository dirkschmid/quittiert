import "server-only";
import { APP_NAME } from "@/lib/brand";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { db } from "@/lib/db";
import type { TaxCategory } from "@/lib/calc";
import { toDateInput } from "@/lib/dates";
import { revenueAccount } from "@/lib/datev";
import { formatDate } from "@/lib/format";
import { euerNote, taxGroups } from "@/lib/reports";
import { readReceiptFile } from "@/lib/server/receipt-storage";
import { EXPENSE_ACCOUNTS } from "@/lib/skr03";
import { createZip, type ZipEntry } from "@/lib/zip";
import { checksumEntry } from "@/lib/checksums";
import { loadDocumentPdf, loadDocumentXml } from "@/features/documents/files";
import { exportRows, toCsv } from "./export";
import { loadAssets, loadReports } from "./queries";
import { registerRow } from "@/lib/depreciation";
import { ReportPdf } from "./report-pdf";


/**
 * Komplettes Steuer-Paket eines Zeitraums als ZIP für Steuerberatung oder eigene Ablage:
 *   01_Einnahmen/  Ausgangsrechnungen und Stornos (Rechnungsdatum im Zeitraum) als PDF + XRechnung
 *   02_Ausgaben/   verbuchte Belege (Belegdatum im Zeitraum), benannt JJJJ-MM-TT_Lieferant_Brutto.ext
 *   03_Auswertung/ EÜR (PDF + CSV), Buchungsjournal (CSV), bei Regelbesteuerung die UStVA, LIESMICH.txt
 * Alles stammt aus dem Archiv bzw. den Originaldateien – nichts wird neu gerendert, was schon festgeschrieben ist.
 */

const csvCell = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const money = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const safe = (s: string, max = 60) =>
  s
    .normalize("NFC")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, max) || "unbekannt";
const EXT: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/xml": "xml" };

export async function buildTaxPackage(year: number, periodCode: string) {
  const data = await loadReports(year, periodCode);
  const { from, to } = data.period;
  const range = { gte: new Date(`${from}T00:00:00`), lte: new Date(`${to}T23:59:59`) };
  const entries: ZipEntry[] = [];
  const journal: string[][] = [];
  const missing: string[] = [];
  const used = new Set<string>();
  const unique = (path: string) => {
    let p = path;
    for (let n = 2; used.has(p); n++) p = path.replace(/(\.[^.]+)$/, `_${n}$1`);
    used.add(p);
    return p;
  };

  // ── 01 Einnahmen ──
  const docs = await db.document.findMany({
    where: { type: { in: ["INVOICE", "CANCELLATION"] }, finalizedAt: { not: null }, issueDate: range },
    orderBy: [{ issueDate: "asc" }, { number: "asc" }],
    select: { id: true, number: true, type: true, issueDate: true, buyerName: true, smallBusiness: true, paidAt: true, items: { select: { taxCategory: true, taxRate: true, lineNet: true } }, payments: { select: { paymentDate: true }, orderBy: { paymentDate: "desc" }, take: 1 } },
  });
  for (const d of docs) {
    const pdf = await loadDocumentPdf(d.id);
    let fileNames: string[] = [];
    if (pdf.ok) fileNames.push(unique(`01_Einnahmen/${pdf.fileName}`));
    else missing.push(`${d.number}: PDF nicht verfügbar (${pdf.error})`);
    if (pdf.ok) entries.push({ name: fileNames[0], data: pdf.data });
    const xml = await loadDocumentXml(d.id);
    if (xml.ok) {
      const name = unique(`01_Einnahmen/${xml.fileName}`);
      entries.push({ name, data: xml.data });
      fileNames.push(name);
    }
    fileNames = fileNames.map((f) => f.split("/").pop()!);
    const groups = taxGroups(d.items.map((i) => ({ category: i.taxCategory as TaxCategory, rate: i.taxRate.toNumber(), lineNet: i.lineNet.toNumber() })), d.smallBusiness);
    for (const g of groups) {
      const account = revenueAccount(g.rate, g.category, d.smallBusiness);
      journal.push([
        toDateInput(d.issueDate),
        d.type === "CANCELLATION" ? "Storno" : "Einnahme",
        d.number ?? "",
        d.buyerName ?? "",
        account,
        d.smallBusiness ? "Erlöse Kleinunternehmer § 19 UStG" : g.category === "S" ? `Erlöse ${g.rate} % USt` : `Erlöse steuerfrei (${g.category})`,
        money(g.base),
        `${g.rate}`,
        money(g.tax),
        money(g.base + g.tax),
        d.payments[0] ? toDateInput(d.payments[0].paymentDate) : "",
        fileNames.join(", "),
      ]);
    }
  }

  // ── 02 Ausgaben ──
  const receipts = await db.receipt.findMany({
    where: { status: "BOOKED", receiptDate: range },
    orderBy: { receiptDate: "asc" },
    select: { id: true, receiptDate: true, supplierName: true, receiptNumber: true, netAmount: true, taxAmount: true, taxRate: true, grossAmount: true, skr03Account: true, paidAt: true, filePath: true, mimeType: true, fileName: true, einvoiceFormat: true },
  });
  for (const r of receipts) {
    const date = r.receiptDate ? toDateInput(r.receiptDate) : "ohne-Datum";
    const gross = r.grossAmount?.toNumber() ?? 0;
    let file = "";
    if (r.filePath) {
      const buf = await readReceiptFile(r.filePath).catch(() => null);
      if (buf) {
        const name = unique(`02_Ausgaben/${date}_${safe(r.supplierName ?? "Lieferant")}_${money(gross)}EUR.${EXT[r.mimeType] ?? "bin"}`);
        entries.push({ name, data: new Uint8Array(buf) });
        file = name.split("/").pop()!;
      } else missing.push(`Beleg ${r.supplierName ?? r.fileName} vom ${date}: Datei fehlt im Speicher`);
    } else missing.push(`Beleg ${r.supplierName ?? r.fileName} vom ${date}: ohne Datei erfasst`);
    const net = r.netAmount?.toNumber() ?? gross - (r.taxAmount?.toNumber() ?? 0);
    journal.push([
      date,
      "Ausgabe",
      r.receiptNumber ?? "",
      r.supplierName ?? "",
      r.skr03Account ?? "",
      r.skr03Account ? (EXPENSE_ACCOUNTS.find((a) => a.code === r.skr03Account)?.label ?? "") : "ohne Kategorie",
      money(net),
      r.taxRate ? `${r.taxRate.toNumber()}` : "gemischt",
      money(r.taxAmount?.toNumber() ?? 0),
      money(gross),
      r.paidAt ? toDateInput(r.paidAt) : "",
      [file, r.einvoiceFormat ? `(${r.einvoiceFormat})` : ""].filter(Boolean).join(" "),
    ]);
  }

  // ── 03 Auswertung ──
  const enc = new TextEncoder();
  const euer = exportRows(data, "euer");
  const notes = [
    "Zufluss-/Abflussprinzip (§ 11 EStG): Einnahmen nach Zahlungseingang, Ausgaben nach Zahlungsdatum der Belege.",
    data.profile.smallBusiness ? "Kleinunternehmer (§ 19 UStG): Ausgaben brutto, kein Vorsteuerabzug." : "Regelbesteuerung: Ausgaben netto, Vorsteuer als eigene Zeile.",
    euerNote(data.profile),
  ];
  const euerPdf = await renderToBuffer(createElement(ReportPdf, { title: euer.title, company: data.companyName, rows: euer.rows, notes }) as Parameters<typeof renderToBuffer>[0]);
  const key = data.period.key;
  entries.push({ name: `03_Auswertung/EUER_${key}.pdf`, data: new Uint8Array(euerPdf) });
  entries.push({ name: `03_Auswertung/EUER_${key}.csv`, data: enc.encode(toCsv(euer.title, euer.rows, data.companyName)) });
  if (!data.profile.smallBusiness) {
    const vat = exportRows(data, "ustva");
    entries.push({ name: `03_Auswertung/UStVA_${key}.csv`, data: enc.encode(toCsv(vat.title, vat.rows, data.companyName)) });
  }
  journal.sort((a, b) => a[0].localeCompare(b[0]));
  const header = ["Datum", "Art", "Belegnummer", "Geschäftspartner", "Konto (SKR03)", "Kontobezeichnung", "Netto", "USt-Satz %", "USt", "Brutto", "Bezahlt am", "Datei"];
  const journalCsv = "﻿" + [header, ...journal].map((row) => row.map(csvCell).join(";")).join("\r\n") + "\r\n";
  entries.push({ name: `03_Auswertung/Buchungsjournal_${key}.csv`, data: enc.encode(journalCsv) });

  // Anlagenverzeichnis (wie Anlage AVEÜR): je Anlage Wert am Anfang, Zugang, AfA, Abgang und Wert am Ende
  const register = (await loadAssets()).map((a) => ({ a, row: registerRow(a, from, to) })).filter((x) => x.row);
  if (register.length) {
    const head = ["Bezeichnung", "Anschaffung/Einlage", "Kosten/Einlagewert", "Nutzungsdauer (Monate)", `Wert am ${formatDate(from)}`, "Zugang", "AfA", "Abgang (Restbuchwert)", `Wert am ${formatDate(to)}`, "Abgang am"];
    const rows = register.map(({ a, row }) => [a.name, formatDate(a.acquiredAt), money(a.cost), String(a.usefulLifeMonths), money(row!.start), money(row!.addition), money(row!.afa), money(row!.disposal), money(row!.end), a.disposedAt ? formatDate(a.disposedAt) : ""]);
    const total = (k: "start" | "addition" | "afa" | "disposal" | "end") => money(register.reduce((sum, x) => sum + x.row![k], 0));
    rows.push(["Summe", "", "", "", total("start"), total("addition"), total("afa"), total("disposal"), total("end"), ""]);
    const csv = "\ufeff" + [head, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
    entries.push({ name: `03_Auswertung/Anlagenverzeichnis_${key}.csv`, data: enc.encode(csv) });
  }

  const readme = [
    `Steuer-Paket ${data.period.label} – ${data.companyName}`,
    `Erstellt am ${formatDate(new Date())} mit ${APP_NAME}.`,
    "",
    `Besteuerung: ${data.profile.smallBusiness ? "Kleinunternehmer (§ 19 UStG)" : `Regelbesteuerung, ${data.profile.method === "IST" ? "Ist" : "Soll"}-Versteuerung`}`,
    "",
    `01_Einnahmen  ${docs.length} Rechnungen/Stornos mit Rechnungsdatum ${formatDate(from)} – ${formatDate(to)} (PDF und XRechnung aus dem GoBD-Archiv).`,
    `02_Ausgaben   ${receipts.length} verbuchte Belege mit Belegdatum im Zeitraum, benannt Datum_Lieferant_Brutto. Originaldateien unverändert.`,
    "03_Auswertung EÜR (PDF/CSV, Zufluss/Abfluss), Buchungsjournal (CSV, Semikolon, Dezimalkomma)" + (data.profile.smallBusiness ? "" : ", Umsatzsteuer-Voranmeldung (CSV)") + (register.length ? ", Anlagenverzeichnis mit AfA (CSV, wie Anlage AVEÜR)." : "."),
    "",
    "Hinweis: Ordner 01/02 folgen dem Rechnungs- bzw. Belegdatum, die EÜR dem Zahlungsdatum. Eine Rechnung vom Dezember,",
    "die im Januar bezahlt wurde, liegt deshalb im Dezember-Paket, zählt aber in der EÜR des Januars.",
    ...(missing.length ? ["", "Nicht enthalten:", ...missing.map((m) => `- ${m}`)] : []),
    "",
    "Aufbewahrung (§ 147 AO, § 14b UStG, Stand 2025):",
    "- Rechnungen, Belege und Kontoauszüge (Buchungsbelege): 8 Jahre",
    "- Bücher und Aufzeichnungen, also EÜR, Buchungsjournal und Anlagenverzeichnis: 10 Jahre",
    "- Geschäftsbriefe (z. B. Angebote, Auftragsbestätigungen): 6 Jahre",
    "Die Frist beginnt mit dem Ende des Kalenderjahres, in dem das Dokument entstanden ist, und endet nicht, solange",
    "die Steuerfestsetzung für das Jahr noch offen ist. Am einfachsten: das ganze Paket 10 Jahre aufheben, E-Rechnungen",
    "(XML) im Originalformat. Gilt nicht für Banken und Versicherungen. Wer nach Handelsrecht buchführt (§ 257 HGB), hebt Buchungsbelege weiter 10 Jahre auf. Im Zweifel fragst du deine Steuerberatung.",
    "",
    "Prüfsummen: PRUEFSUMMEN.sha256 enthält für jede Datei den SHA-256-Wert. Wurde eine Datei nach dem Export verändert,",
    "stimmt ihre Prüfsumme nicht mehr. So lässt sich zeigen, dass Rechnungen und Belege unverändert sind. Prüfen auf Mac und Linux mit",
    "  shasum -a 256 -c PRUEFSUMMEN.sha256",
    "unter Windows je Datei mit: certutil -hashfile <Datei> SHA256",
  ].join("\r\n");
  entries.push({ name: "03_Auswertung/LIESMICH.txt", data: enc.encode(readme) });
  entries.push(checksumEntry(entries));

  return { zip: createZip(entries), fileName: `Steuerpaket_${safe(data.companyName, 40)}_${key}.zip`, counts: { invoices: docs.length, receipts: receipts.length, missing: missing.length } };
}
