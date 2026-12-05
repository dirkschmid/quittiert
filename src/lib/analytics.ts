import type { ReportEntry } from "./reports";

/**
 * Auswertungen unter *Berichte*: Kunden, Zahlungsmoral, Projekte, Angebote, Ausgaben. Umsatz heißt hier „in Rechnung
 * gestellt (netto)“ nach Rechnungsdatum, Stornos gegengerechnet; die EÜR rechnet dagegen nach Zahlungseingang.
 * Rein und testbar, ohne Datenbank.
 */

export type Span = { from: string; to: string };

export type AnInvoice = {
  id: string;
  number: string;
  type: "INVOICE" | "CANCELLATION";
  issueDate: string;
  dueDate: string | null;
  /** Kundennummer-ID oder, ohne Kundenkarte, der Name */
  customerKey: string;
  customerName: string;
  net: number;
  gross: number;
  payments: { date: string; amount: number }[];
  /** Rechnung storniert (dann zählt sie nicht als offen oder unpünktlich) */
  cancelled: boolean;
  /** Angebot, aus dem die Rechnung entstand */
  quoteId: string | null;
};

export type AnQuote = {
  id: string;
  number: string;
  subject: string;
  customerName: string;
  issueDate: string;
  status: string;
  net: number;
  decidedAt: string | null;
  rejectionReason: string | null;
};
export type AnTime = {
  projectId: string;
  projectName: string;
  customerName: string;
  date: string;
  minutes: number;
  billable: boolean;
  invoiceId: string | null;
};
export type AnReceipt = {
  id: string;
  supplier: string;
  category: string;
  date: string;
  amount: number;
};

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const within = (d: string | null | undefined, s: Span) => !!d && d >= s.from && d <= s.to;
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
const entry = (i: AnInvoice): ReportEntry => ({
  id: i.id,
  kind: "invoice",
  href: `/rechnungen/${i.id}`,
  date: i.issueDate,
  title: i.number,
  detail: i.type === "CANCELLATION" ? `${i.customerName} · Storno` : i.customerName,
  amount: i.net,
});

// ── Kunden ──────────────────────────────────────────────────

export type CustomerRow = {
  key: string;
  name: string;
  net: number;
  share: number;
  prevNet: number;
  count: number;
  entries: ReportEntry[];
};
export type CustomerRanking = {
  rows: CustomerRow[];
  total: number;
  prevTotal: number;
  concentration: string | null;
};

export function customerRanking(invoices: AnInvoice[], period: Span, prev: Span): CustomerRanking {
  const map = new Map<string, CustomerRow>();
  const row = (i: AnInvoice) => {
    let r = map.get(i.customerKey);
    if (!r)
      map.set(
        i.customerKey,
        (r = {
          key: i.customerKey,
          name: i.customerName,
          net: 0,
          share: 0,
          prevNet: 0,
          count: 0,
          entries: [],
        }),
      );
    return r;
  };
  for (const i of invoices) {
    if (within(i.issueDate, period)) {
      const r = row(i);
      r.net = r2(r.net + i.net);
      if (i.type === "INVOICE") r.count++;
      r.entries.push(entry(i));
    } else if (within(i.issueDate, prev)) {
      const r = row(i);
      r.prevNet = r2(r.prevNet + i.net);
    }
  }
  const all = [...map.values()];
  const total = r2(all.reduce((s, r) => s + r.net, 0));
  const prevTotal = r2(all.reduce((s, r) => s + r.prevNet, 0));
  const rows = all
    .filter((r) => Math.abs(r.net) >= 0.01)
    .map((r) => ({
      ...r,
      share: total > 0 ? r.net / total : 0,
      entries: r.entries.sort((a, b) => a.date.localeCompare(b.date)),
    }))
    .sort((a, b) => b.net - a.net);
  // Klumpenrisiko: ab der Hälfte des Umsatzes bei einem Kunden ein ruhiger Hinweis
  const top = rows[0];
  const concentration = top && rows.length > 1 && top.share >= 0.5 ? `${Math.round(top.share * 100)} % des Umsatzes von einem Kunden (${top.name}).` : null;
  return { rows, total, prevTotal, concentration };
}

// ── Zahlungsmoral ───────────────────────────────────────────

export type PaymentBehaviour = {
  avgDays: number | null;
  onTimeShare: number | null;
  paidCount: number;
  overdueOpen: number;
  overdueCount: number;
};

/**
 * Je Kunde über alle Rechnungen: Tage vom Rechnungsdatum bis zur letzten Zahlung (vollständig bezahlte Rechnungen),
 * Anteil bis zur Fälligkeit bezahlter Rechnungen und heute offen Überfälliges. Stornierte Rechnungen zählen nicht.
 */
export function paymentBehaviour(invoices: AnInvoice[], today: string): Map<string, PaymentBehaviour> {
  const acc = new Map<
    string,
    {
      days: number[];
      onTime: number;
      withDue: number;
      overdueOpen: number;
      overdueCount: number;
    }
  >();
  for (const i of invoices) {
    if (i.type !== "INVOICE" || i.cancelled || i.gross <= 0) continue;
    let a = acc.get(i.customerKey);
    if (!a)
      acc.set(
        i.customerKey,
        (a = {
          days: [],
          onTime: 0,
          withDue: 0,
          overdueOpen: 0,
          overdueCount: 0,
        }),
      );
    const paid = r2(i.payments.reduce((s, p) => s + p.amount, 0));
    const open = r2(i.gross - paid);
    if (open < 0.01 && i.payments.length) {
      const last = i.payments
        .map((p) => p.date)
        .sort()
        .at(-1)!;
      a.days.push(Math.max(0, dayDiff(i.issueDate, last)));
      if (i.dueDate) {
        a.withDue++;
        if (last <= i.dueDate) a.onTime++;
      }
    } else if (i.dueDate && i.dueDate < today) {
      a.overdueOpen = r2(a.overdueOpen + open);
      a.overdueCount++;
    }
  }
  return new Map(
    [...acc].map(([k, a]) => [
      k,
      {
        avgDays: a.days.length ? Math.round(a.days.reduce((s, d) => s + d, 0) / a.days.length) : null,
        onTimeShare: a.withDue ? a.onTime / a.withDue : null,
        paidCount: a.days.length,
        overdueOpen: a.overdueOpen,
        overdueCount: a.overdueCount,
      },
    ]),
  );
}

// ── Projekte ────────────────────────────────────────────────

export type ProjectRow = {
  id: string;
  name: string;
  customerName: string;
  hours: number;
  hoursInPeriod: number;
  billableShare: number;
  invoicedNet: number;
  rate: number | null;
};

/**
 * Je Projekt über alle Zeiten: Stunden, darauf entfallender Rechnungsbetrag und effektiver Stundensatz. Enthält eine
 * Rechnung Zeiten aus mehreren Projekten, verteilt sich ihr Netto nach Minuten. Der Satz rechnet mit allen erfassten
 * Stunden, auch den nicht abrechenbaren: Das ist, was die Arbeit tatsächlich eingebracht hat.
 */
export function projectRates(times: AnTime[], invoices: AnInvoice[], period: Span): ProjectRow[] {
  const invoiceNet = new Map(invoices.filter((i) => i.type === "INVOICE" && !i.cancelled).map((i) => [i.id, i.net]));
  const minutesPerInvoice = new Map<string, number>();
  for (const t of times)
    if (t.invoiceId && invoiceNet.has(t.invoiceId)) minutesPerInvoice.set(t.invoiceId, (minutesPerInvoice.get(t.invoiceId) ?? 0) + t.minutes);
  const map = new Map<
    string,
    {
      row: ProjectRow;
      minutes: number;
      billable: number;
      period: number;
      net: number;
    }
  >();
  for (const t of times) {
    let p = map.get(t.projectId);
    if (!p)
      map.set(
        t.projectId,
        (p = {
          row: {
            id: t.projectId,
            name: t.projectName,
            customerName: t.customerName,
            hours: 0,
            hoursInPeriod: 0,
            billableShare: 0,
            invoicedNet: 0,
            rate: null,
          },
          minutes: 0,
          billable: 0,
          period: 0,
          net: 0,
        }),
      );
    p.minutes += t.minutes;
    if (t.billable) p.billable += t.minutes;
    if (within(t.date, period)) p.period += t.minutes;
    if (t.invoiceId && invoiceNet.has(t.invoiceId)) p.net += (invoiceNet.get(t.invoiceId)! * t.minutes) / minutesPerInvoice.get(t.invoiceId)!;
  }
  return [...map.values()]
    .filter((p) => p.period > 0 || p.net > 0)
    .map(({ row, minutes, billable, period: inPeriod, net }) => ({
      ...row,
      hours: r2(minutes / 60),
      hoursInPeriod: r2(inPeriod / 60),
      billableShare: minutes ? billable / minutes : 0,
      invoicedNet: r2(net),
      rate: minutes && net > 0 ? r2(net / (minutes / 60)) : null,
    }))
    .sort((a, b) => b.invoicedNet - a.invoicedNet || b.hoursInPeriod - a.hoursInPeriod);
}

// ── Angebote ────────────────────────────────────────────────

export type QuoteBilling = {
  id: string;
  number: string;
  subject: string;
  customerName: string;
  quoteNet: number;
  invoicedNet: number;
  share: number;
  entries: ReportEntry[];
};

/** Angebote mit daraus entstandenen Rechnungen (eine davon im Zeitraum): Angebotssumme gegen Abgerechnetes. */
export function quoteBilling(quotes: AnQuote[], invoices: AnInvoice[], period: Span): QuoteBilling[] {
  const byQuote = new Map<string, AnInvoice[]>();
  for (const i of invoices) if (i.quoteId && i.type === "INVOICE" && !i.cancelled) byQuote.set(i.quoteId, [...(byQuote.get(i.quoteId) ?? []), i]);
  return quotes
    .filter((q) => byQuote.get(q.id)?.some((i) => within(i.issueDate, period)))
    .map((q) => {
      const list = byQuote.get(q.id)!;
      const invoicedNet = r2(list.reduce((s, i) => s + i.net, 0));
      return {
        id: q.id,
        number: q.number,
        subject: q.subject,
        customerName: q.customerName,
        quoteNet: q.net,
        invoicedNet,
        share: q.net > 0 ? invoicedNet / q.net : 0,
        entries: list.map(entry),
      };
    })
    .sort((a, b) => b.invoicedNet - a.invoicedNet);
}

export type QuoteQuarter = {
  label: string;
  sent: number;
  accepted: number;
  rejected: number;
  open: number;
  rate: number | null;
  avgDecisionDays: number | null;
};
export type QuoteFunnel = {
  quarters: QuoteQuarter[];
  reasons: { reason: string; count: number }[];
};

/** Angebote eines Jahres je Quartal (nach Angebotsdatum): gesendet, angenommen, abgelehnt, Quote, Tage bis zur Entscheidung. */
export function quoteFunnel(quotes: AnQuote[], year: number): QuoteFunnel {
  const sent = quotes.filter((q) => q.issueDate.startsWith(`${year}-`) && q.status !== "DRAFT" && q.status !== "SUPERSEDED");
  const quarters = [1, 2, 3, 4].map((n) => {
    const list = sent.filter((q) => Math.floor((Number(q.issueDate.slice(5, 7)) - 1) / 3) + 1 === n);
    const accepted = list.filter((q) => q.status === "ACCEPTED");
    const rejected = list.filter((q) => q.status === "REJECTED");
    const decided = [...accepted, ...rejected].filter((q) => q.decidedAt);
    return {
      label: `${n}. Quartal`,
      sent: list.length,
      accepted: accepted.length,
      rejected: rejected.length,
      open: list.length - accepted.length - rejected.length,
      rate: accepted.length + rejected.length ? accepted.length / (accepted.length + rejected.length) : null,
      avgDecisionDays: decided.length ? Math.round(decided.reduce((s, q) => s + Math.max(0, dayDiff(q.issueDate, q.decidedAt!)), 0) / decided.length) : null,
    };
  });
  const counts = new Map<string, number>();
  for (const q of sent) if (q.status === "REJECTED") counts.set(q.rejectionReason ?? "OTHER", (counts.get(q.rejectionReason ?? "OTHER") ?? 0) + 1);
  return {
    quarters,
    reasons: [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
  };
}

// ── Ausgaben ────────────────────────────────────────────────

export type ExpenseRow = {
  key: string;
  label: string;
  amount: number;
  prevAmount: number;
  share: number;
  entries: ReportEntry[];
};
export type ExpenseBreakdown = {
  total: number;
  prevTotal: number;
  byCategory: ExpenseRow[];
  bySupplier: ExpenseRow[];
};

/** Ausgaben nach Kategorie und Lieferant (Belegdatum), mit dem Vorjahreszeitraum. Lieferanten: die größten zehn. */
export function expenseBreakdown(receipts: AnReceipt[], period: Span, prev: Span): ExpenseBreakdown {
  const group = (keyOf: (r: AnReceipt) => string, labelOf: (r: AnReceipt) => string) => {
    const map = new Map<string, ExpenseRow>();
    for (const r of receipts) {
      const now = within(r.date, period);
      if (!now && !within(r.date, prev)) continue;
      const key = keyOf(r);
      let row = map.get(key);
      if (!row)
        map.set(
          key,
          (row = {
            key,
            label: labelOf(r),
            amount: 0,
            prevAmount: 0,
            share: 0,
            entries: [],
          }),
        );
      if (now) {
        row.amount = r2(row.amount + r.amount);
        row.entries.push({
          id: r.id,
          kind: "receipt",
          href: `/belege/${r.id}`,
          date: r.date,
          title: r.supplier,
          detail: r.category,
          amount: r.amount,
        });
      } else row.prevAmount = r2(row.prevAmount + r.amount);
    }
    return [...map.values()];
  };
  const cats = group(
    (r) => r.category,
    (r) => r.category,
  );
  const total = r2(cats.reduce((s, r) => s + r.amount, 0));
  const prevTotal = r2(cats.reduce((s, r) => s + r.prevAmount, 0));
  const finish = (rows: ExpenseRow[], limit?: number) =>
    rows
      .filter((r) => Math.abs(r.amount) >= 0.01 || Math.abs(r.prevAmount) >= 0.01)
      .map((r) => ({
        ...r,
        share: total > 0 ? r.amount / total : 0,
        entries: r.entries.sort((a, b) => a.date.localeCompare(b.date)),
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, limit);
  return {
    total,
    prevTotal,
    byCategory: finish(cats),
    bySupplier: finish(
      group(
        (r) => r.supplier.trim().toLowerCase(),
        (r) => r.supplier,
      ),
      10,
    ),
  };
}
