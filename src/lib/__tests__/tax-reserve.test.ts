import { describe, expect, it } from "vitest";
import { invoiceReserve, paidNetShares, reserveFor, taxReserveSummary, type ReserveInvoice } from "../tax-reserve";

const inv = (over: Partial<ReserveInvoice> = {}): ReserveInvoice => ({
  type: "INVOICE",
  status: "PAID",
  netTotal: 200,
  grossTotal: 200,
  payments: [{ amount: 200, date: "2026-11-10" }],
  ...over,
});
const TODAY = "2026-11-15";

describe("Steuer-Rücklage", () => {
  it("Kleinunternehmer: netto gleich brutto, 35 % von 200 € sind 70 €", () => {
    const s = taxReserveSummary([inv()], 35, 0, TODAY);
    expect(s.year).toMatchObject({ paidNet: 200, reserve: 70, saved: 0, missing: 70, ahead: 0 });
    expect(s.month).toMatchObject({ paidNet: 200, reserve: 70 });
    expect(s.expected).toEqual({ openNet: 0, reserve: 0 });
  });

  it("Regelbesteuerung: Umsatzsteuer zählt nicht mit (1.190 € brutto = 1.000 € netto, 350 €)", () => {
    const s = taxReserveSummary(
      [inv({ netTotal: 1000, grossTotal: 1190, payments: [{ amount: 1190, date: "2026-11-02" }] })],
      35,
      0,
      TODAY,
    );
    expect(s.year.paidNet).toBe(1000);
    expect(s.year.reserve).toBe(350);
  });

  it("Teilzahlung zählt anteilig, der Rest steht als erwartet da", () => {
    const s = taxReserveSummary(
      [inv({ status: "PARTIALLY_PAID", netTotal: 1000, grossTotal: 1190, payments: [{ amount: 595, date: "2026-11-02" }] })],
      35,
      0,
      TODAY,
    );
    expect(s.year.paidNet).toBe(500);
    expect(s.year.reserve).toBe(175);
    expect(s.expected).toEqual({ openNet: 500, reserve: 175 });
  });

  it("offene Rechnung zählt erst bei Zahlungseingang, bis dahin nur als erwartet", () => {
    const s = taxReserveSummary([inv({ status: "OPEN", payments: [] })], 35, 0, TODAY);
    expect(s.year.reserve).toBe(0);
    expect(s.month.reserve).toBe(0);
    expect(s.expected).toEqual({ openNet: 200, reserve: 70 });
  });

  it("Überzahlung zählt nicht mit", () => {
    const s = taxReserveSummary([inv({ payments: [{ amount: 500, date: "2026-11-10" }] })], 35, 0, TODAY);
    expect(s.year.paidNet).toBe(200);
  });

  it("Entwürfe, stornierte Rechnungen, Stornobelege und Angebote zählen nicht", () => {
    const s = taxReserveSummary(
      [
        inv({ status: "DRAFT" }),
        inv({ status: "CANCELLED" }),
        inv({ type: "CANCELLATION", netTotal: -200, grossTotal: -200, payments: [] }),
        inv({ type: "QUOTE", status: "OPEN" }),
      ],
      35,
      0,
      TODAY,
    );
    expect(s.year.paidNet).toBe(0);
    expect(s.expected.openNet).toBe(0);
  });

  it("Monat und Jahr richten sich nach dem Zahlungsdatum, nicht nach dem Rechnungsdatum", () => {
    const s = taxReserveSummary(
      [
        inv({ payments: [{ amount: 200, date: "2026-10-31" }] }),
        inv({ payments: [{ amount: 200, date: "2025-12-31" }] }),
        inv({ payments: [{ amount: 200, date: "2026-11-01" }] }),
      ],
      35,
      0,
      TODAY,
    );
    expect(s.year.paidNet).toBe(400);
    expect(s.month.paidNet).toBe(200);
  });

  it("schon Zurückgelegtes senkt den Rest; darüber steht der Vorsprung", () => {
    expect(taxReserveSummary([inv()], 35, 50, TODAY).year).toMatchObject({ saved: 50, missing: 20, ahead: 0 });
    expect(taxReserveSummary([inv()], 35, 100, TODAY).year).toMatchObject({ missing: 0, ahead: 30 });
    expect(taxReserveSummary([inv()], 35, -5, TODAY).year.saved).toBe(0);
  });

  it("Satz 0 ergibt überall 0, anderer Satz rechnet mit", () => {
    expect(taxReserveSummary([inv()], 0, 0, TODAY).year.reserve).toBe(0);
    expect(taxReserveSummary([inv()], 40, 0, TODAY).year.reserve).toBe(80);
  });

  it("Zahlungen werden nach Datum gedeckelt, nicht nach Reihenfolge der Eingabe", () => {
    const shares = paidNetShares(
      inv({
        payments: [
          { amount: 150, date: "2026-11-12" },
          { amount: 150, date: "2026-11-05" },
        ],
      }),
    );
    expect(shares).toEqual([
      { date: "2026-11-05", net: 150 },
      { date: "2026-11-12", net: 50 },
    ]);
  });

  it("Rechnung einzeln: Gesamt und bisher fälliger Teil", () => {
    expect(invoiceReserve(1000, 1190, 0, 35)).toEqual({ total: 350, due: 0 });
    expect(invoiceReserve(1000, 1190, 595, 35)).toEqual({ total: 350, due: 175 });
    expect(invoiceReserve(1000, 1190, 5000, 35)).toEqual({ total: 350, due: 350 });
    expect(invoiceReserve(0, 0, 0, 35)).toEqual({ total: 0, due: 0 });
    expect(reserveFor(333.33, 35)).toBe(116.67);
  });
});
