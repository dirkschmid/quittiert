import "server-only";
import { REVERSE_CHARGE } from "@/lib/receipt-hints";
import { db } from "@/lib/db";
import type { TaxCategory } from "@/lib/calc";
import type { HomeOfficeData } from "@/lib/home-office";
import { toDateInput } from "@/lib/dates";
import { inPeriod, vatDueDate, type Period } from "@/lib/periods";
import {
  computeIncomeStatement,
  computeSmallBusinessMonitor,
  computeVatReturn,
  parseReportPeriod,
  previousYearPeriod,
  taxGroups,
  vatPaymentEffectiveDate,
  type ReportDocument,
  type ReportAsset,
  type ReportReceipt,
  type ReportVatPayment,
  type TaxProfile,
} from "@/lib/reports";
import { accountLabel, canonicalAccount } from "@/lib/skr03";
import { getCompanySettings } from "@/features/settings/queries";

const iso = (d: Date) => toDateInput(d);

/** Festgeschriebene Rechnungen und Stornos mit Positionen und Zahlungen. Entwürfe zählen nie. */
export async function loadDocuments(): Promise<ReportDocument[]> {
  const rows = await db.document.findMany({
    where: { type: { in: ["INVOICE", "CANCELLATION"] }, status: { not: "DRAFT" }, finalizedAt: { not: null } },
    select: {
      id: true, number: true, type: true, issueDate: true, buyerName: true, buyerCountryCode: true, smallBusiness: true,
      netTotal: true, taxTotal: true, grossTotal: true,
      items: { select: { taxCategory: true, taxRate: true, lineNet: true } },
      payments: { select: { id: true, paymentDate: true, amount: true } },
    },
  });
  return rows.map((d) => ({
    id: d.id,
    number: d.number ?? "–",
    type: d.type as ReportDocument["type"],
    issueDate: iso(d.issueDate),
    buyerName: d.buyerName ?? "",
    buyerCountryCode: d.buyerCountryCode ?? "DE",
    smallBusiness: d.smallBusiness,
    netTotal: d.netTotal.toNumber(),
    taxTotal: d.taxTotal.toNumber(),
    grossTotal: d.grossTotal.toNumber(),
    groups: taxGroups(d.items.map((i) => ({ category: i.taxCategory as TaxCategory, rate: i.taxRate.toNumber(), lineNet: i.lineNet.toNumber() })), d.smallBusiness),
    payments: d.payments.map((p) => ({ id: p.id, date: iso(p.paymentDate), amount: p.amount.toNumber() })),
  }));
}

/** Nur verbuchte Belege – „Zu prüfen“ ist noch keine Betriebsausgabe. */
export async function loadReceipts(): Promise<ReportReceipt[]> {
  const rows = await db.receipt.findMany({
    where: { status: "BOOKED" },
    select: { id: true, supplierName: true, receiptNumber: true, receiptDate: true, paidAt: true, netAmount: true, taxAmount: true, grossAmount: true, skr03Account: true, skr03Label: true, reverseCharge: true, asset: { select: { id: true } } },
  });
  return rows.map((r) => {
    const gross = r.grossAmount?.toNumber() ?? 0;
    const tax = r.taxAmount?.toNumber() ?? 0;
    return {
      id: r.id,
      supplierName: r.supplierName ?? "Unbekannter Lieferant",
      receiptNumber: r.receiptNumber,
      receiptDate: r.receiptDate ? iso(r.receiptDate) : null,
      paidAt: r.paidAt ? iso(r.paidAt) : null,
      net: r.netAmount?.toNumber() ?? gross - tax,
      tax,
      gross,
      account: r.skr03Account,
      accountLabel: r.skr03Label ?? accountName(r.skr03Account),
      assetId: r.asset?.id ?? null,
      reverseCharge: r.reverseCharge === "EU" || r.reverseCharge === "NON_EU" ? r.reverseCharge : null,
    };
  });
}

/** Anlagenverzeichnis für die AfA in EÜR, Dashboard und Rücklage */
export async function loadAssets(): Promise<ReportAsset[]> {
  const rows = await db.asset.findMany({ orderBy: { acquiredAt: "asc" } });
  return rows.map((a) => ({
    id: a.id,
    name: a.name,
    acquiredAt: iso(a.acquiredAt),
    cost: a.cost.toNumber(),
    usefulLifeMonths: a.usefulLifeMonths,
    fullFirstYear: a.fullFirstYear,
    disposedAt: a.disposedAt ? iso(a.disposedAt) : null,
    disposalKind: (a.disposalKind as ReportAsset["disposalKind"]) ?? null,
    disposalProceeds: a.disposalProceeds?.toNumber() ?? null,
  }));
}

/** Zahlungen ans Finanzamt und Erstattungen für die EÜR */
export async function loadVatPayments(): Promise<ReportVatPayment[]> {
  const rows = await db.vatPayment.findMany({ orderBy: { paidAt: "asc" } });
  return rows.map((v) => ({
    id: v.id,
    kind: v.kind as ReportVatPayment["kind"],
    amount: v.amount.toNumber(),
    paidAt: iso(v.paidAt),
    periodKey: v.periodKey,
    dueDate: v.dueDate ? iso(v.dueDate) : null,
    assignedYear: v.assignedYear,
    purpose: v.purpose,
    note: v.note,
  }));
}

/** Homeoffice-Tage und die im Hauptjob angesetzten Tage je Jahr */
export async function loadHomeOffice(): Promise<HomeOfficeData> {
  const [days, years] = await Promise.all([db.homeOfficeDay.findMany({ where: { atHome: true }, select: { date: true }, orderBy: { date: "asc" } }), db.homeOfficeYear.findMany()]);
  return { days: days.map((d) => d.date), otherJobDays: Object.fromEntries(years.map((y) => [y.year, y.otherJobDays])) };
}

const accountName = (code: string | null) => accountLabel(code);
/** EÜR-Gruppe je Konto; zusammengelegte Konten (4925 → 4920) landen in einer Zeile. */
export const groupOf = (code: string | null) => {
  if (!code) return { code: "ohne", label: "Ohne Kategorie" };
  const c = canonicalAccount(code);
  return { code: c, label: accountName(c)! };
};

export type ReportsData = Awaited<ReturnType<typeof loadReports>>;
import { filingStateFor } from "./filings";
import { elsterReadiness } from "@/lib/elster/readiness";

/** Alles für /berichte und den Export eines Zeitraums. */
export async function loadReports(year: number, periodCode: string | undefined) {
  const [company, docs, receipts, assets, vatPayments, homeOffice] = await Promise.all([getCompanySettings(), loadDocuments(), loadReceipts(), loadAssets(), loadVatPayments(), loadHomeOffice()]);
  const profile: TaxProfile = { smallBusiness: company ? company.isSmallBusiness : true, method: company?.taxationMethod ?? "IST" };
  const period: Period = parseReportPeriod(year, periodCode);
  const previous = previousYearPeriod(period);
  const statement = computeIncomeStatement(docs, receipts, period, profile, groupOf, assets, vatPayments, homeOffice);
  // Noch nicht verbuchte Belege (zu prüfen, Klärungsbedarf) im Zeitraum oder ohne Datum: fehlen in den Zahlen
  const pendingReceipts = await db.receipt.count({
    where: {
      status: { in: ["INBOX", "CLARIFY"] },
      OR: [{ receiptDate: null }, { receiptDate: { gte: new Date(`${period.from}T00:00:00`), lte: new Date(`${period.to}T23:59:59`) } }],
    },
  });
  // Verbuchte Belege mit Vermerk „Reverse Charge“, bei denen der Sitz des Anbieters noch fehlt: fehlen in der Voranmeldung
  const zeroTax = profile.smallBusiness
    ? []
    : await db.receipt.findMany({
        where: {
          status: "BOOKED",
          reverseCharge: null,
          OR: [{ taxAmount: null }, { taxAmount: 0 }],
          // Fahrten haben einen Eigenbeleg ohne Lieferantenrechnung
          mileageTrip: null,
          receiptDate: { gte: new Date(`${period.from}T00:00:00`), lte: new Date(`${period.to}T23:59:59`) },
        },
        select: { id: true, supplierName: true, receiptDate: true, ocrText: true, description: true },
        orderBy: { receiptDate: "asc" },
      });
  const undecidedReverseCharge = zeroTax
    .filter((r) => REVERSE_CHARGE.test(`${r.supplierName ?? ""}\n${r.ocrText ?? ""}\n${r.description ?? ""}`))
    .map((r) => ({ id: r.id, supplier: r.supplierName ?? "Unbekannter Lieferant", date: iso(r.receiptDate!) }));
  const prevStatement = computeIncomeStatement(docs, receipts, previous, profile, groupOf, assets, vatPayments, homeOffice);

  const years = new Set<number>([new Date().getFullYear(), year]);
  for (const d of docs) {
    years.add(Number(d.issueDate.slice(0, 4)));
    for (const p of d.payments) years.add(Number(p.date.slice(0, 4)));
  }
  for (const r of receipts) for (const v of [r.receiptDate, r.paidAt]) if (v) years.add(Number(v.slice(0, 4)));

  for (const d of homeOffice.days) years.add(Number(d.slice(0, 4)));

  return {
    profile,
    vatPeriod: company?.vatPeriod ?? "MONTHLY",
    companyName: company?.companyName ?? "",
    period,
    previous,
    vatDue: vatDueDate(period, !!company?.vatDeadlineExtension),
    vatDeadlineExtension: !!company?.vatDeadlineExtension,
    vat: computeVatReturn(docs, receipts, period, profile.method),
    statement,
    prevStatement: { period: previous, totalIncome: prevStatement.totalIncome, totalExpenses: prevStatement.totalExpenses, profit: prevStatement.profit },
    monitor: computeSmallBusinessMonitor(docs, Number(period.from.slice(0, 4))),
    years: [...years].sort((a, b) => b - a),
    pendingReceipts,
    undecidedReverseCharge,
    /** Erfasste Zahlungen und Erstattungen zu diesem Voranmeldungszeitraum (für die Karte „Abgegeben“) */
    vatPayments: period.kind !== "year" ? vatPayments.filter((v) => v.periodKey === period.key) : [],
    /** Alle Zahlungen und Erstattungen, die in der EÜR dieses Zeitraums zählen (Liste unter der EÜR, nur Regelbesteuerte) */
    vatPaymentsCounted: profile.smallBusiness ? [] : vatPayments.filter((v) => inPeriod(vatPaymentEffectiveDate(v), period)),
    /** Abgegebene Voranmeldung dieses Zeitraums und Vergleich mit heute (nur Monat/Quartal, nicht Kleinunternehmer) */
    filing: period.kind !== "year" && !profile.smallBusiness ? await filingStateFor(period, docs, receipts) : null,
    /** Was für die Datei für Mein ELSTER fehlt (Steuernummer, Bundesland); null = Datei möglich */
    elsterProblem: elsterReadiness(company),
  };
}
