import { describe, expect, it } from "vitest";
import {
  customerRanking,
  expenseBreakdown,
  paymentBehaviour,
  projectRates,
  quoteBilling,
  quoteFunnel,
  type AnInvoice,
  type AnQuote,
  type AnTime,
} from "../analytics";

const Y = { from: "2026-01-01", to: "2026-12-31" };
const PREV = { from: "2025-01-01", to: "2025-12-31" };
const inv = (o: Partial<AnInvoice> & Pick<AnInvoice, "id" | "issueDate" | "net">): AnInvoice => ({
  number: o.id,
  type: "INVOICE",
  dueDate: null,
  customerKey: "a",
  customerName: "Alpha GmbH",
  gross: o.net * 1.19,
  payments: [],
  cancelled: false,
  quoteId: null,
  ...o,
});

describe("Kunden", () => {
  const invoices = [
    inv({ id: "1", issueDate: "2026-02-01", net: 6000 }),
    inv({
      id: "2",
      issueDate: "2026-05-01",
      net: 2000,
      customerKey: "b",
      customerName: "Beta",
    }),
    // Storno einer Alpha-Rechnung im Zeitraum: zählt negativ
    inv({ id: "3", issueDate: "2026-06-01", net: 1000 }),
    inv({
      id: "3s",
      type: "CANCELLATION",
      issueDate: "2026-06-10",
      net: -1000,
    }),
    inv({ id: "4", issueDate: "2025-09-01", net: 3000 }),
    // Über den Jahreswechsel: Rechnungsdatum entscheidet
    inv({ id: "5", issueDate: "2027-01-02", net: 9999 }),
  ];
  const r = customerRanking(invoices, Y, PREV);

  it("Rangliste mit Anteil, Vorjahr und Storno gegengerechnet", () => {
    expect(r.total).toBe(8000);
    expect(r.prevTotal).toBe(3000);
    expect(r.rows.map((x) => [x.name, x.net, Math.round(x.share * 100), x.prevNet, x.count])).toEqual([
      ["Alpha GmbH", 6000, 75, 3000, 2],
      ["Beta", 2000, 25, 0, 1],
    ]);
    expect(r.rows[0].entries.map((e) => e.amount)).toEqual([6000, 1000, -1000]);
  });

  it("Hinweis bei Klumpenrisiko", () => {
    expect(r.concentration).toBe("75 % des Umsatzes von einem Kunden (Alpha GmbH).");
    expect(customerRanking([inv({ id: "x", issueDate: "2026-01-01", net: 100 })], Y, PREV).concentration).toBeNull();
  });
});

describe("Zahlungsmoral", () => {
  it("Tage bis zur Zahlung, Pünktlichkeit, offen Überfälliges; Stornierte zählen nicht", () => {
    const m = paymentBehaviour(
      [
        inv({
          id: "1",
          issueDate: "2026-01-01",
          dueDate: "2026-01-15",
          net: 100,
          gross: 119,
          payments: [{ date: "2026-01-11", amount: 119 }],
        }),
        inv({
          id: "2",
          issueDate: "2026-02-01",
          dueDate: "2026-02-15",
          net: 100,
          gross: 119,
          payments: [
            { date: "2026-02-10", amount: 50 },
            { date: "2026-03-03", amount: 69 },
          ],
        }),
        inv({
          id: "3",
          issueDate: "2026-11-01",
          dueDate: "2026-11-15",
          net: 100,
          gross: 119,
          payments: [{ date: "2026-11-20", amount: 19 }],
        }),
        inv({
          id: "4",
          issueDate: "2026-11-01",
          dueDate: "2026-11-15",
          net: 100,
          gross: 119,
          cancelled: true,
        }),
      ],
      "2026-12-05",
    ).get("a")!;
    expect(m).toEqual({
      avgDays: 20,
      onTimeShare: 0.5,
      paidCount: 2,
      overdueOpen: 100,
      overdueCount: 1,
    });
  });
});

describe("Projekte und Angebote", () => {
  const t = (o: Partial<AnTime> & Pick<AnTime, "projectId" | "minutes">): AnTime => ({
    projectName: o.projectId === "p1" ? "Website" : "Wartung",
    customerName: "Alpha GmbH",
    date: "2026-03-01",
    billable: true,
    invoiceId: null,
    ...o,
  });

  it("effektiver Stundensatz: Rechnung mit zwei Projekten anteilig nach Minuten, alle Stunden zählen", () => {
    const rows = projectRates(
      [
        t({ projectId: "p1", minutes: 600, invoiceId: "r1" }),
        t({ projectId: "p2", minutes: 120, invoiceId: "r1" }),
        t({ projectId: "p1", minutes: 120, billable: false }),
        t({ projectId: "p2", minutes: 60, date: "2025-12-01" }),
      ],
      [inv({ id: "r1", issueDate: "2026-04-01", net: 1200 })],
      Y,
    );
    expect(rows.map((r) => [r.name, r.hours, r.hoursInPeriod, r.invoicedNet, r.rate, Math.round(r.billableShare * 100)])).toEqual([
      ["Website", 12, 12, 1000, 83.33, 83],
      ["Wartung", 3, 2, 200, 66.67, 100],
    ]);
  });

  it("Angebot gegen Abgerechnetes, auch in Teilen; Stornierte zählen nicht", () => {
    const q: AnQuote = {
      id: "q1",
      number: "A-1",
      subject: "Relaunch",
      customerName: "Alpha GmbH",
      issueDate: "2026-01-10",
      status: "ACCEPTED",
      net: 10000,
      decidedAt: "2026-01-20",
      rejectionReason: null,
    };
    const rows = quoteBilling(
      [q],
      [
        inv({ id: "t1", issueDate: "2026-03-01", net: 4000, quoteId: "q1" }),
        inv({ id: "t2", issueDate: "2026-07-01", net: 3000, quoteId: "q1" }),
        inv({
          id: "t3",
          issueDate: "2026-08-01",
          net: 999,
          quoteId: "q1",
          cancelled: true,
        }),
      ],
      Y,
    );
    expect(rows.map((r) => [r.number, r.quoteNet, r.invoicedNet, r.share])).toEqual([["A-1", 10000, 7000, 0.7]]);
  });

  it("Angebote im Verlauf: je Quartal, Quote, Tage bis zur Entscheidung, Absagegründe", () => {
    const q = (o: Partial<AnQuote> & Pick<AnQuote, "id" | "issueDate" | "status">): AnQuote => ({
      number: o.id,
      subject: "",
      customerName: "",
      net: 1000,
      decidedAt: null,
      rejectionReason: null,
      ...o,
    });
    const f = quoteFunnel(
      [
        q({
          id: "1",
          issueDate: "2026-01-05",
          status: "ACCEPTED",
          decidedAt: "2026-01-15",
        }),
        q({
          id: "2",
          issueDate: "2026-02-05",
          status: "REJECTED",
          decidedAt: "2026-02-25",
          rejectionReason: "PRICE",
        }),
        q({ id: "3", issueDate: "2026-03-05", status: "OPEN" }),
        q({ id: "4", issueDate: "2026-03-06", status: "SUPERSEDED" }),
        q({
          id: "5",
          issueDate: "2026-05-05",
          status: "REJECTED",
          decidedAt: "2026-05-06",
          rejectionReason: "PRICE",
        }),
        q({ id: "6", issueDate: "2026-05-06", status: "DRAFT" }),
      ],
      2026,
    );
    expect(f.quarters[0]).toEqual({
      label: "1. Quartal",
      sent: 3,
      accepted: 1,
      rejected: 1,
      open: 1,
      rate: 0.5,
      avgDecisionDays: 15,
    });
    expect(f.quarters[1]).toMatchObject({ sent: 1, rate: 0 });
    expect(f.quarters[2]).toMatchObject({
      sent: 0,
      rate: null,
      avgDecisionDays: null,
    });
    expect(f.reasons).toEqual([{ reason: "PRICE", count: 2 }]);
  });
});

describe("Ausgaben", () => {
  it("nach Kategorie und Lieferant, mit Vorjahr; Lieferanten-Schreibweise egal", () => {
    const e = expenseBreakdown(
      [
        {
          id: "1",
          supplier: "Adobe",
          category: "Software",
          date: "2026-02-01",
          amount: 60,
        },
        {
          id: "2",
          supplier: "adobe ",
          category: "Software",
          date: "2026-03-01",
          amount: 60,
        },
        {
          id: "3",
          supplier: "Hosting AG",
          category: "Internet",
          date: "2026-03-01",
          amount: 30,
        },
        {
          id: "4",
          supplier: "Adobe",
          category: "Software",
          date: "2025-03-01",
          amount: 50,
        },
      ],
      Y,
      PREV,
    );
    expect(e.total).toBe(150);
    expect(e.prevTotal).toBe(50);
    expect(e.byCategory.map((r) => [r.label, r.amount, r.prevAmount, r.share])).toEqual([
      ["Software", 120, 50, 0.8],
      ["Internet", 30, 0, 0.2],
    ]);
    expect(e.bySupplier.map((r) => [r.label, r.amount, r.entries.length])).toEqual([
      ["Adobe", 120, 2],
      ["Hosting AG", 30, 1],
    ]);
  });
});
