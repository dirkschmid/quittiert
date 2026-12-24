import "server-only";
import { followUpState } from "@/features/documents/follow-up";
import { db } from "@/lib/db";
import { isOverdue } from "@/features/documents/status";
import { getCompanySettings } from "@/features/settings/queries";
import { currentPeriod, inPeriod, vatDueDate } from "@/lib/periods";
import type { DocumentStatusValue } from "@/features/documents/types";
import { getWeeklyLimitOverview } from "@/features/limits/queries";
import { isoWeek } from "@/features/limits/weekly-hours";
import { buildTodos } from "./todos";
import { dueDownPayments } from "@/features/documents/installments";
import { authMode } from "@/lib/auth/session";
import { backupAlarm } from "@/features/system/backup-alarm";
import { readBackupStatus } from "@/features/system/backup-status";
import { DEFAULT_RESERVE_PERCENT, taxReserveSummary } from "@/lib/tax-reserve";
import { computeIncomeStatement, computeSmallBusinessMonitor, periodCode } from "@/lib/reports";
import { yearPeriod } from "@/lib/periods";
import { groupOf, loadAssets, loadDocuments, loadHomeOffice, loadReceipts, loadVatPayments } from "@/features/reports/queries";
import { countDueRecurring } from "@/features/recurring/queries";
import { availableNet, prevMonthNetToDate } from "./figures";
import { filingDeviations } from "@/features/reports/filings";
import { buildMonthClose, MONTH_CLOSE_LAST_DAY } from "@/lib/month-close";
import { missingReceipts, STREAK } from "@/lib/expected-receipts";
import { yearCloseDue } from "@/lib/year-close";
import { loadYearClose } from "@/features/reports/year-close";
import { getBillingWatch } from "@/features/documents/billing-watch";
import { monthPeriod, quarterPeriod } from "@/lib/periods";
import type { DashboardData, MonthlyFigure } from "./types";

const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const MONTHS_LONG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Kennzahlen nach Soll-Versteuerung: Einnahmen = festgeschriebene Rechnungen nach Rechnungsdatum (netto),
 * Ausgaben = erfasste Belege nach Belegdatum (netto). Stornierte Rechnungen und Entwürfe zählen nicht.
 */
const limitsOf = (m: ReturnType<typeof computeSmallBusinessMonitor>): NonNullable<DashboardData["smallBusinessLimits"]> => ({
  year: m.year,
  prior: { revenue: m.priorYear.revenue, limit: m.priorYear.limit, state: m.priorYear.state },
  current: { revenue: m.currentYear.revenue, limit: m.currentYear.limit, state: m.currentYear.state },
});

/** Gesendete Angebote, bei denen sich Nachfassen lohnt; das dringendste zuerst (abgelaufen, dann bald ablaufend). */
async function quoteFollowUps(now: Date) {
  const open = await db.document.findMany({
    where: { type: "QUOTE", status: "OPEN" },
    select: { id: true, number: true, buyerName: true, grossTotal: true, status: true, validUntil: true, sentAt: true, dispatchedAt: true, issueDate: true, followedUpAt: true },
  });
  const due = open
    .map((q) => ({ q, s: followUpState({ ...q, sentAt: q.dispatchedAt ?? q.sentAt }, now) }))
    .filter((x): x is { q: (typeof open)[number]; s: Extract<ReturnType<typeof followUpState>, { due: true }> } => x.s.due)
    // abgelaufen zuerst, dann nach Tagen bis zum Ablauf; „ohne Antwort“ danach
    .sort((a, b) => (a.s.reason === "silent" ? 1 : 0) - (b.s.reason === "silent" ? 1 : 0) || a.s.days - b.s.days);
  const first = due[0];
  return {
    count: due.length,
    total: Math.round(due.reduce((s, x) => s + x.q.grossTotal.toNumber(), 0) * 100) / 100,
    first: first ? { id: first.q.id, label: `${first.q.number ?? "Angebot"} · ${first.q.buyerName ?? "ohne Kunde"}`, text: first.s.text, expired: first.s.reason === "expired" } : null,
  };
}

/** Offene Abbuchungen im Bankabgleich (ohne Beleg, nicht ignoriert): Anzahl und Summe. */
async function bankWithoutReceipt() {
  const r = await db.bankTransaction.aggregate({ where: { status: "UNMATCHED", amount: { lt: 0 } }, _count: true, _sum: { amount: true } });
  return { count: r._count, total: Math.abs(r._sum.amount?.toNumber() ?? 0) };
}

export async function getDashboardData(now = new Date()): Promise<DashboardData> {
  const from = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const [invoices, receipts, company, inboxCount, drafts, hourLimit, recurringDue, reportDocs, reportReceipts, clarifyCount] = await Promise.all([
    db.document.findMany({
      // Stornierte Rechnungen bleiben im Umsatz ihres Monats; die Stornorechnung (negativ) gleicht sie
      // im Monat ihrer Ausstellung aus (§ 17 UStG) → Saldo 0
      where: { type: { in: ["INVOICE", "CANCELLATION"] }, status: { not: "DRAFT" } },
      select: {
        id: true, type: true, number: true, status: true, issueDate: true, dueDate: true, netTotal: true, taxTotal: true, grossTotal: true, paidAmount: true, paidAt: true, sentAt: true, buyerName: true,
        payments: { select: { id: true, amount: true, paymentDate: true } },
      },
    }),
    db.receipt.findMany({
      // nur verbuchte Belege – „Zu prüfen“ zählt noch nicht
      where: { status: "BOOKED", receiptDate: { gte: from } },
      select: { id: true, receiptDate: true, netAmount: true, taxAmount: true, grossAmount: true, supplierName: true, skr03Account: true, skr03Label: true, bookedAt: true },
    }),
    getCompanySettings(),
    db.receipt.count({ where: { status: "INBOX" } }),
    db.document.findMany({
      where: { type: "INVOICE", status: "DRAFT" },
      orderBy: { createdAt: "desc" },
      select: { id: true, grossTotal: true, buyerName: true },
    }),
    getWeeklyLimitOverview(0),
    countDueRecurring(),
    loadDocuments(),
    loadReceipts(),
    db.receipt.count({ where: { status: "CLARIFY" } }),
  ]);

  // Monatsreihen
  const buckets = new Map<string, MonthlyFigure>();
  for (let i = 0; i < 6; i++) {
    const d = new Date(from.getFullYear(), from.getMonth() + i, 1);
    buckets.set(key(d), { month: key(d), label: MONTHS[d.getMonth()], income: 0, expenses: 0 });
  }
  for (const inv of invoices) {
    const b = buckets.get(key(inv.issueDate));
    if (b) b.income += inv.netTotal.toNumber();
  }
  // Kleinunternehmer (§ 19 UStG): Vorsteuer nicht abziehbar → Aufwand = Bruttobetrag
  const smallBusiness = !!company?.isSmallBusiness;
  for (const r of receipts) {
    const b = r.receiptDate && buckets.get(key(r.receiptDate));
    if (b) b.expenses += (smallBusiness ? r.grossAmount?.toNumber() : r.netAmount?.toNumber()) ?? 0;
  }
  const monthly = [...buckets.values()].map((m) => ({ ...m, income: r2(m.income), expenses: r2(m.expenses) }));
  const current = monthly.at(-1)!;
  const prev = monthly.at(-2)!;

  // Offene Posten: bei Teilzahlungen zählt nur der verbleibende Restbetrag
  let total = 0, count = 0, overdueTotal = 0, overdueCount = 0, partialCount = 0;
  const overdueList: { id: string; label: string; dueDate: Date }[] = [];
  for (const inv of invoices) {
    if (inv.type !== "INVOICE" || inv.status === "CANCELLED") continue; // keine Forderung mehr
    const open = inv.grossTotal.toNumber() - inv.payments.reduce((s, p) => s + p.amount.toNumber(), 0);
    if (open <= 0.004) continue;
    total += open;
    count++;
    if (inv.status === "PARTIALLY_PAID") partialCount++;
    if (isOverdue("INVOICE", inv.status as DocumentStatusValue, inv.dueDate, now)) {
      overdueTotal += open;
      overdueCount++;
      if (inv.dueDate) overdueList.push({ id: inv.id, label: `${inv.number ?? "Entwurf"} · ${inv.buyerName ?? "ohne Kunde"}`, dueDate: inv.dueDate });
    }
  }
  // Die am längsten überfällige Rechnung steht im Hinweis „Heute zu tun“ vorn
  overdueList.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  // USt-Voranmeldung des laufenden Zeitraums (Monat/Quartal laut Einstellungen)
  //  Ist-Versteuerung: USt der im Zeitraum vereinnahmten (bezahlten) Rechnungen
  //  Soll-Versteuerung: USt der im Zeitraum ausgestellten Rechnungen
  //  Vorsteuer: verbuchte Eingangsbelege nach Belegdatum (Abzug ab Rechnungserhalt, § 15 UStG)
  const method = company?.taxationMethod ?? "IST";
  const vatPeriod = currentPeriod(company?.vatPeriod === "QUARTERLY" ? "quarter" : "month", now);
  const iso = (d: Date | null) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : null);
  // Ist: USt anteilig je Zahlungseingang im Zeitraum (auch Teilzahlungen, § 13 Abs. 1 Nr. 1 b UStG)
  const outputTax =
    method === "IST"
      ? invoices.reduce((s, i) => {
          const gross = i.grossTotal.toNumber();
          if (!gross) return s;
          const received = i.payments.filter((p) => inPeriod(iso(p.paymentDate), vatPeriod)).reduce((a, p) => a + p.amount.toNumber(), 0);
          return s + (i.taxTotal.toNumber() * Math.min(received, gross)) / gross;
        }, 0)
      : invoices.filter((i) => inPeriod(iso(i.issueDate), vatPeriod)).reduce((s, i) => s + i.taxTotal.toNumber(), 0);
  const inputTax = receipts.filter((r) => inPeriod(iso(r.receiptDate), vatPeriod)).reduce((s, r) => s + (r.taxAmount?.toNumber() ?? 0), 0);

  // Steuer-Rücklage: Netto der bezahlten Rechnungen × Satz, bereits Zurückgelegtes von Hand (Hinweis, keine Buchung)
  const reservePercent = company?.taxReservePercent ?? DEFAULT_RESERVE_PERCENT;
  const reserveYear = now.getFullYear();
  const saved = (await db.taxReserveYear.findUnique({ where: { year: reserveYear } }))?.savedAmount.toNumber() ?? 0;
  const taxReserve =
    reservePercent > 0
      ? {
          summary: taxReserveSummary(
            invoices.map((i) => ({
              type: i.type,
              status: i.status,
              netTotal: i.netTotal.toNumber(),
              grossTotal: i.grossTotal.toNumber(),
              payments: i.payments.map((p) => ({ amount: p.amount.toNumber(), date: iso(p.paymentDate)! })),
            })),
            reservePercent,
            saved,
            iso(now)!,
          ),
          year: reserveYear,
          monthLabel: MONTHS_LONG[now.getMonth()],
        }
      : null;
  const reserve = taxReserve?.summary.year.reserve ?? 0;

  // Verfügbares Netto im laufenden Jahr: Überschuss − Rücklage − darin enthaltene USt (Herleitung in figures.ts)
  const profile = { smallBusiness, method };
  const year = yearPeriod(now.getFullYear());
  const statement = computeIncomeStatement(reportDocs, reportReceipts, year, profile, groupOf, await loadAssets(), await loadVatPayments(), await loadHomeOffice());
  const available = availableNet({ statement, reserve, reservePercent, smallBusiness, year: now.getFullYear() });

  const deviations = smallBusiness ? [] : await filingDeviations(reportDocs, reportReceipts);

  const projects = await getBillingWatch();

  // Monatsabschluss für den Vormonat (1. bis 10.): Häkchen aus vorhandenen Daten, Nicht-Zutreffendes entfällt
  let monthClose: DashboardData["monthClose"] = null;
  if (now.getDate() <= MONTH_CLOSE_LAST_DAY) {
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    const upToEnd = { OR: [{ receiptDate: { lte: prevEnd } }, { receiptDate: null, createdAt: { lte: prevEnd } }] };
    const prevTime = { billable: true, date: { gte: prevStart, lte: prevEnd } };
    const prevMonth = `${prevStart.getFullYear()}-${String(prevStart.getMonth() + 1).padStart(2, "0")}`;
    // Für „Alle Belege da“: Belege der drei Monate davor bis Ende Vormonat, egal in welchem Status (hochgeladen ist hochgeladen)
    const lookback = new Date(prevStart.getFullYear(), prevStart.getMonth() - STREAK, 1);
    const [openInbox, openClarify, imports, unmatched, timeTotal, timeOpen, recentReceipts, confirmation] = await Promise.all([
      db.receipt.count({ where: { status: "INBOX", ...upToEnd } }),
      db.receipt.count({ where: { status: "CLARIFY", ...upToEnd } }),
      db.bankImport.count(),
      db.bankTransaction.count({ where: { status: "UNMATCHED", date: { lte: prevEnd } } }),
      db.timeEntry.count({ where: prevTime }),
      db.timeEntry.groupBy({ by: ["customerId"], where: { ...prevTime, invoiced: false }, _sum: { durationMinutes: true } }),
      db.receipt.findMany({ where: { receiptDate: { gte: lookback, lte: prevEnd } }, select: { supplierName: true, receiptDate: true, skr03Account: true } }),
      db.monthClose.findUnique({ where: { month: prevMonth } }),
    ]);
    const missing = missingReceipts(recentReceipts.map((r) => ({ supplier: r.supplierName, date: iso(r.receiptDate)!, account: r.skr03Account })), [prevMonth]);
    // Offene Zeiten: gehören sie zu genau einem laufenden Projekt, führt der Link direkt ins Abrechnen (Projekt, sonst Angebot)
    const openMinutes = timeOpen.reduce((s, t) => s + (t._sum.durationMinutes ?? 0), 0);
    const openCustomers = new Set(timeOpen.map((t) => t.customerId));
    const watchQuotes = projects.filter((p) => openCustomers.size === 1 && p.openMinutes > 0);
    const prevMonthParam = `${prevStart.getFullYear()}-${String(prevStart.getMonth() + 1).padStart(2, "0")}`;
    const watched = watchQuotes.length === 1 ? watchQuotes[0] : null;
    const timeHref = watched ? (watched.project ? `/projekte/${watched.project.id}?abrechnen` : `/angebote/${watched.quoteId}?abrechnen=${prevMonthParam}`) : "/zeiterfassung";
    const quarterEnd = prevStart.getMonth() % 3 === 2;
    const vatPeriodPrev = !smallBusiness && (company?.vatPeriod !== "QUARTERLY" || quarterEnd)
      ? company?.vatPeriod === "QUARTERLY"
        ? quarterPeriod(prevStart.getFullYear(), Math.floor(prevStart.getMonth() / 3) + 1)
        : monthPeriod(prevStart.getFullYear(), prevStart.getMonth())
      : null;
    const filed = vatPeriodPrev ? await db.vatFiling.count({ where: { periodKey: vatPeriodPrev.key } }) : 0;
    const prevYear = prevStart.getFullYear();
    const prevSaved = reservePercent > 0 ? ((await db.taxReserveYear.findUnique({ where: { year: prevYear } }))?.savedAmount.toNumber() ?? 0) : 0;
    const prevSummary =
      reservePercent > 0
        ? taxReserveSummary(
            invoices.map((i) => ({ type: i.type, status: i.status, netTotal: i.netTotal.toNumber(), grossTotal: i.grossTotal.toNumber(), payments: i.payments.map((p) => ({ amount: p.amount.toNumber(), date: iso(p.paymentDate)! })) })),
            reservePercent,
            prevSaved,
            iso(prevEnd)!,
          )
        : null;
    const prevFigures = monthly.at(-2)!;
    const close = buildMonthClose({
      today: now,
      monthLabel: MONTHS_LONG[prevStart.getMonth()],
      month: prevMonth,
      receiptsConfirmed: !!confirmation?.receiptsConfirmedAt,
      missing,
      inbox: openInbox,
      clarify: openClarify,
      bankUnmatched: imports > 0 ? unmatched : null,
      openTime: timeTotal > 0 ? { minutes: openMinutes, href: timeHref } : null,
      vat: vatPeriodPrev ? { filed: filed > 0, deviates: deviations.some((d) => d.period.key === vatPeriodPrev.key), href: `/berichte?jahr=${vatPeriodPrev.from.slice(0, 4)}&zeitraum=${periodCode(vatPeriodPrev)}` } : null,
      reserve: prevSummary ? { due: prevSummary.year.reserve, saved: prevSaved } : null,
      figures: { revenue: prevFigures.income, expenses: prevFigures.expenses, reserveMonth: prevSummary?.month.reserve ?? 0 },
    });
    monthClose = close && { ...close, reserveSheet: prevSummary ? { summary: prevSummary, year: prevYear, monthLabel: MONTHS_LONG[prevStart.getMonth()] } : null };
  }

  const vatDue = vatDueDate(vatPeriod, !!company?.vatDeadlineExtension);
  // Nur im Serverbetrieb (mit Login): lokal und in Tests gibt es keine Sicherung zu überwachen. BACKUP_ALARM=off schaltet den Alarm ab.
  const backup = authMode() === "on" && process.env.BACKUP_ALARM !== "off" ? backupAlarm(await readBackupStatus(), now) : null;
  const todos = buildTodos({
    overdue: { count: overdueCount, total: r2(overdueTotal), first: overdueList[0] ? { id: overdueList[0].id, label: overdueList[0].label } : null },
    drafts: {
      count: drafts.length,
      total: r2(drafts.reduce((s, d) => s + d.grossTotal.toNumber(), 0)),
      first: drafts[0] ? { id: drafts[0].id, label: drafts[0].buyerName ?? "ohne Kunde" } : null,
    },
    inboxCount,
    clarifyCount,
    bankWithoutReceipt: await bankWithoutReceipt(),
    corrections: deviations.map((d) => ({ message: d.message, href: `/berichte?jahr=${d.period.from.slice(0, 4)}&zeitraum=${periodCode(d.period)}` })),
    recurringDue,
    followUps: await quoteFollowUps(now),
    downPayments: await dueDownPayments(now),
    // Ohne gespeicherte Firmendaten ist die Besteuerung noch nicht gewählt: keine Voranmeldung ankündigen
    vat: smallBusiness || !company
      ? null
      : { payable: r2(outputTax - inputTax), period: vatPeriod.label, dueDate: vatDue, href: `/berichte?jahr=${vatPeriod.from.slice(0, 4)}&zeitraum=${periodCode(vatPeriod)}` },
    weeklyLimit: hourLimit ? { used: hourLimit.current.used, limit: hourLimit.limit, week: isoWeek(hourLimit.currentWeek), level: hourLimit.current.level } : null,
    backup: backup && backup.level !== "ok" ? { level: backup.level, ageDays: backup.ageDays } : null,
    now,
  });

  // Vergleich mit dem echten Netto-Umsatz des Vormonats bis zum selben Tag (siehe figures.ts)
  // Jahresabschluss: Karte, bis das Jahr als abgeschlossen markiert ist
  const closeYear = yearCloseDue(now);
  let yearClose: DashboardData["yearClose"] = null;
  // Nur mit Buchungen im Jahr: Eine frische Installation hat noch nichts abzuschließen
  const yearRange = closeYear !== null ? { gte: new Date(closeYear, 0, 1), lte: new Date(closeYear, 11, 31, 23, 59, 59) } : null;
  const bookedInYear =
    yearRange !== null &&
    (await db.document.count({ where: { type: "INVOICE", finalizedAt: { not: null }, issueDate: yearRange } })) + (await db.receipt.count({ where: { status: "BOOKED", receiptDate: yearRange } })) > 0;
  if (closeYear !== null && bookedInYear && !(await db.yearClose.findUnique({ where: { year: closeYear } }))?.closedAt) {
    const yc = await loadYearClose(closeYear);
    yearClose = { year: closeYear, done: yc.done, total: yc.checks.length };
  }

  const prevNetToDate = prevMonthNetToDate(invoices.map((i) => ({ issueDate: i.issueDate, net: i.netTotal.toNumber() })), now);

  return {
    monthly,
    revenue: {
      label: MONTHS_LONG[now.getMonth()],
      net: current.income,
      prevMonthLabel: MONTHS_LONG[(now.getMonth() + 11) % 12],
      prevNet: prev.income,
      prevNetToDate,
    },
    available,
    taxReserve,
    monthClose,
    yearClose,
    projects,
    receivables: { total: r2(total), count, overdueTotal: r2(overdueTotal), overdueCount, partialCount },
    smallBusinessLimits: smallBusiness ? limitsOf(computeSmallBusinessMonitor(reportDocs, now.getFullYear())) : null,
    todos,
  };
}
