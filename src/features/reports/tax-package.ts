import "server-only";
import { APP_NAME } from "@/lib/brand";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import type { TaxCategory } from "@/lib/calc";
import { toDateInput } from "@/lib/dates";
import { revenueAccount } from "@/lib/datev";
import { formatDate } from "@/lib/format";
import { euerNote, taxGroups } from "@/lib/reports";
import { EXPENSE_ACCOUNTS } from "@/lib/skr03";
import { createZip } from "@/lib/zip";
import { checksumEntry } from "@/lib/checksums";
import { exportRows, toCsv } from "./export";
import { loadAssets, loadHomeOffice, loadReports } from "./queries";
import { countedDays, DAY_RATE } from "@/lib/home-office";
import { registerRow } from "@/lib/depreciation";
import { ReportPdf } from "./report-pdf";
import { createFiling, fileExpenses, fileIncome, FOLDERS, money, safeName, toCsvRows } from "./ablage";


/**
 * Komplettes Steuer-Paket eines Zeitraums als ZIP für Steuerberatung oder eigene Ablage, Aufbau wie in `ablage.ts`:
 *   01_Einnahmen/  Rechnungen/, Stornos/ (Rechnungsdatum im Zeitraum) als PDF, XRechnung/ getrennt
 *   02_Ausgaben/   verbuchte Belege (Belegdatum im Zeitraum) je Monat, benannt Datum_Nummer_Lieferant_Brutto.ext
 *   03_Auswertung/ EÜR (PDF + CSV), Buchungsjournal (CSV), bei Regelbesteuerung die UStVA, LIESMICH.txt
 *   Übersicht.csv  jede Datei mit Datum, Art, Nummer, Partner, Betrag und Pfad
 * Alles stammt aus dem Archiv bzw. den Originaldateien – nichts wird neu gerendert, was schon festgeschrieben ist.
 */

export async function buildTaxPackage(year: number, periodCode: string) {
  const data = await loadReports(year, periodCode);
  const { from, to } = data.period;
  const range = { gte: new Date(`${from}T00:00:00`), lte: new Date(`${to}T23:59:59`) };
  const filing = createFiling();
  const { entries, missing } = filing;
  const journal: string[][] = [];

  // ── 01 Einnahmen ──
  const { docs, files: docFiles } = await fileIncome(filing, range);
  for (const d of docs) {
    const fileNames = docFiles.get(d.id) ?? [];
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
  const { receipts, files: receiptFiles } = await fileExpenses(filing, range);
  for (const r of receipts) {
    const date = r.receiptDate ? toDateInput(r.receiptDate) : "ohne-Datum";
    const gross = r.grossAmount?.toNumber() ?? 0;
    const file = receiptFiles.get(r.id) ?? "";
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
    euerNote(data.profile, Number(data.period.from.slice(0, 4))),
  ];
  const euerPdf = await renderToBuffer(createElement(ReportPdf, { title: euer.title, company: data.companyName, rows: euer.rows, notes }) as Parameters<typeof renderToBuffer>[0]);
  const key = data.period.key;
  entries.push({ name: `${FOLDERS.reports}/EUER_${key}.pdf`, data: new Uint8Array(euerPdf) });
  entries.push({ name: `${FOLDERS.reports}/EUER_${key}.csv`, data: enc.encode(toCsv(euer.title, euer.rows, data.companyName)) });
  if (!data.profile.smallBusiness) {
    const vat = exportRows(data, "ustva");
    entries.push({ name: `${FOLDERS.reports}/UStVA_${key}.csv`, data: enc.encode(toCsv(vat.title, vat.rows, data.companyName)) });
  }
  journal.sort((a, b) => a[0].localeCompare(b[0]));
  const header = ["Datum", "Art", "Belegnummer", "Geschäftspartner", "Konto (SKR03)", "Kontobezeichnung", "Netto", "USt-Satz %", "USt", "Brutto", "Bezahlt am", "Datei"];
  const journalCsv = toCsvRows([header, ...journal]);
  entries.push({ name: `${FOLDERS.reports}/Buchungsjournal_${key}.csv`, data: enc.encode(journalCsv) });

  // Anlagenverzeichnis (wie Anlage AVEÜR): je Anlage Wert am Anfang, Zugang, AfA, Abgang und Wert am Ende
  const register = (await loadAssets()).map((a) => ({ a, row: registerRow(a, from, to) })).filter((x) => x.row);
  if (register.length) {
    const head = ["Bezeichnung", "Anschaffung/Einlage", "Kosten/Einlagewert", "Nutzungsdauer (Monate)", `Wert am ${formatDate(from)}`, "Zugang", "AfA", "Abgang (Restbuchwert)", `Wert am ${formatDate(to)}`, "Abgang am"];
    const rows = register.map(({ a, row }) => [a.name, formatDate(a.acquiredAt), money(a.cost), String(a.usefulLifeMonths), money(row!.start), money(row!.addition), money(row!.afa), money(row!.disposal), money(row!.end), a.disposedAt ? formatDate(a.disposedAt) : ""]);
    const total = (k: "start" | "addition" | "afa" | "disposal" | "end") => money(register.reduce((sum, x) => sum + x.row![k], 0));
    rows.push(["Summe", "", "", "", total("start"), total("addition"), total("afa"), total("disposal"), total("end"), ""]);
    const csv = toCsvRows([head, ...rows]);
    entries.push({ name: `${FOLDERS.reports}/Anlagenverzeichnis_${key}.csv`, data: enc.encode(csv) });
  }

  // Aufzeichnung der Homeoffice-Tage: Nachweis für die Tagespauschale
  const homeDays = countedDays(await loadHomeOffice()).filter((d) => d >= from && d <= to);
  if (homeDays.length) {
    const csv = toCsvRows([["Datum", "Tagespauschale"], ...homeDays.map((d) => [formatDate(d), money(DAY_RATE)]), ["Summe", money(homeDays.length * DAY_RATE)]]);
    entries.push({ name: `${FOLDERS.reports}/Homeoffice-Tage_${key}.csv`, data: enc.encode(csv) });
  }

  const readme = [
    `Steuer-Paket ${data.period.label} – ${data.companyName}`,
    `Erstellt am ${formatDate(new Date())} mit ${APP_NAME}.`,
    "",
    `Besteuerung: ${data.profile.smallBusiness ? "Kleinunternehmer (§ 19 UStG)" : `Regelbesteuerung, ${data.profile.method === "IST" ? "Ist" : "Soll"}-Versteuerung`}`,
    "",
    "Übersicht.csv jede Datei mit Datum, Art, Nummer, Geschäftspartner, Betrag und Pfad. In Excel oder Numbers öffnen und filtern.",
    `01_Einnahmen  ${docs.length} Rechnungen/Stornos mit Rechnungsdatum ${formatDate(from)} – ${formatDate(to)} als PDF aus dem GoBD-Archiv, E-Rechnungen (XRechnung) im Unterordner XRechnung.`,
    `02_Ausgaben   ${receipts.length} verbuchte Belege mit Belegdatum im Zeitraum, je Monat ein Ordner. Originaldateien unverändert.`,
    "              Dateinamen: Datum_Nummer_Geschäftspartner_Brutto. Die Nummer ist dieselbe wie im Buchungsjournal und im DATEV-Belegfeld.",
    "03_Auswertung EÜR (PDF/CSV, Zufluss/Abfluss), Buchungsjournal (CSV, Semikolon, Dezimalkomma)" + (data.profile.smallBusiness ? "" : ", Umsatzsteuer-Voranmeldung (CSV)") + (register.length ? ", Anlagenverzeichnis mit AfA (CSV, wie Anlage AVEÜR)" : "") + (homeDays.length ? ", Homeoffice-Tage (CSV)." : "."),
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
  entries.push({ name: `${FOLDERS.reports}/LIESMICH.txt`, data: enc.encode(readme) });
  entries.push({ name: "Übersicht.csv", data: enc.encode(filing.overview()) });
  entries.push(checksumEntry(entries));

  return { zip: createZip(entries), fileName: `Steuerpaket_${safeName(data.companyName, 40)}_${key}.zip`, counts: { invoices: docs.length, receipts: receipts.length, missing: missing.length } };
}
